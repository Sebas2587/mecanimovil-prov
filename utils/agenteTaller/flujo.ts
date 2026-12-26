/**
 * Conversación del Agente del taller para consultar, crear y modificar servicios.
 *
 * No hay guion fijo: cada mensaje rellena los datos que traiga y el agente
 * pregunta solo lo primero que falta. Nada se guarda sin confirmación.
 */
import type { CrearServicioData, ServicioOferta } from '@/services/serviciosApi';
import type { EstadoAgente, Fila, Flujo, Opcion, Paso, Puertos, Referencia, RepuestoBorrador, Respuesta } from './tipos';
import { clp, esCancelar, esNo, esSi, intencion, leerMonto, menciona, parecido, plano } from './texto';
import {
  cuantas,
  filtrarOfertas,
  lineaOferta,
  marcaIdDe,
  modeloIdDe,
  ofertaDuplicada,
  responderLista,
  servicioIdDe,
  totalRepuestos,
  validarBorrador,
  vehiculoDeOferta,
} from './servicios';

export const ESTADO_INICIAL: EstadoAgente = { flujo: null, hiloId: null, historial: [] };

export type Contexto = { puedeEditarServicios: boolean };

/** Bajo esto no es un precio en pesos: se vuelve a preguntar. */
const MONTO_MINIMO = 1000;
const MONTO_MAXIMO = 20_000_000;

type Turno = { flujo: Flujo | null; respuesta: Respuesta };

export function siguientePaso(f: Flujo): Paso {
  if (!f.servicio) return f.candidatos?.length ? 'elegir_servicio' : 'servicio';
  if (f.marca === undefined) return 'vehiculo';
  if (f.marca && f.modelo === undefined) return 'modelo';
  if (f.conRepuestos === undefined) return 'tipo';
  if (f.conRepuestos) {
    if (f.repuestos.length === 0) return 'repuestos';
    if (f.repuestos.some((r) => !r.precio)) {
      if (!f.busqueda) return 'buscar';
      return 'precios';
    }
  }
  if (f.manoObra === undefined) return 'mano_obra';
  return 'confirmar';
}

const CANCELAR = { etiqueta: 'Cancelar', envia: 'Cancelar' };

function pregunta(f: Flujo, ofertas: ServicioOferta[]): Respuesta {
  const paso = f.paso;
  const nombre = f.servicio?.nombre ?? 'el servicio';
  const pendiente = f.repuestos.find((r) => !r.precio);
  switch (paso) {
    case 'servicio':
      return { texto: '¿Qué servicio quieres crear? Dime el nombre, por ejemplo «cambio de pastillas de freno».', opciones: [CANCELAR] };
    case 'elegir_servicio':
      return {
        texto: 'En el catálogo hay varios parecidos. ¿Cuál es?',
        opciones: [...(f.candidatos ?? []).map((c) => ({ etiqueta: c.nombre, envia: c.nombre })), CANCELAR],
      };
    case 'vehiculo':
      return {
        texto: `¿Para qué vehículos es «${nombre}»? Puedes decir «todas las marcas», una marca o marca y modelo.`,
        opciones: [{ etiqueta: 'Todas las marcas', envia: 'Todas las marcas' }, CANCELAR],
      };
    case 'modelo':
      return {
        texto: `¿Algún modelo de ${f.marca?.nombre} en particular o todos?`,
        opciones: [{ etiqueta: 'Todos los modelos', envia: 'Todos los modelos' }, CANCELAR],
      };
    case 'tipo':
      return {
        texto: '¿El precio incluye repuestos o es solo mano de obra?',
        opciones: [{ etiqueta: 'Con repuestos', envia: 'Con repuestos' }, { etiqueta: 'Solo mano de obra', envia: 'Sin repuestos' }, CANCELAR],
      };
    case 'repuestos':
      return { texto: '¿Qué repuestos incluye? Sepáralos con comas e indica la cantidad si es más de uno, por ejemplo «pastillas, 2 discos».', opciones: [CANCELAR] };
    case 'buscar':
      return {
        texto: '¿Busco precios de referencia de esos repuestos en tiendas en internet? Si ya los sabes, dímelos.',
        opciones: [{ etiqueta: 'Buscar precios', envia: 'Sí, buscar precios' }, { etiqueta: 'Los escribo yo', envia: 'No, los escribo yo' }, CANCELAR],
      };
    case 'vehiculo_ref':
      return { texto: '¿Para qué auto busco las referencias? Dime marca, modelo y año, por ejemplo «Toyota Yaris 2018».', opciones: [{ etiqueta: 'No buscar', envia: 'No, los escribo yo' }, CANCELAR] };
    case 'precios': {
      const ref = pendiente?.referencia?.precio;
      const conRef = f.repuestos.some((r) => !r.precio && r.referencia?.precio);
      return {
        texto: `¿Cuánto cobras por ${pendiente?.nombre}${pendiente && pendiente.cantidad > 1 ? ' (precio por unidad)' : ''}?`,
        opciones: [
          ...(ref ? [{ etiqueta: `Usar ${clp(ref)}`, envia: String(ref) }] : []),
          ...(conRef ? [{ etiqueta: 'Usar las referencias', envia: 'Usar referencias' }] : []),
          CANCELAR,
        ],
      };
    }
    case 'mano_obra': {
      const previas = ofertas
        .filter((o) => servicioIdDe(o) === f.servicio?.id && o.id !== f.ofertaId)
        .slice(0, 2);
      return {
        texto: `¿Cuánto cobras de mano de obra (sin IVA)?${previas.length ? ` Hoy tienes: ${previas.map(lineaOferta).join('; ')}.` : ''}`,
        opciones: [CANCELAR],
      };
    }
    default:
      return { texto: '¿Qué quieres cambiar?', opciones: [CANCELAR] };
  }
}

export function resumenBorrador(f: Flujo, ofertas: ServicioOferta[]): Respuesta {
  const { errores, avisos } = validarBorrador(f, ofertas);
  const rep = totalRepuestos(f);
  const mo = f.manoObra ?? 0;
  const total = mo + rep;
  const vehiculo = f.marca ? [f.marca.nombre, f.modelo?.nombre ?? 'todos los modelos'].join(' ') : 'Todas las marcas';
  const filas: Fila[] = [
    { titulo: 'Vehículo', detalle: vehiculo },
    { titulo: 'Mano de obra', meta: clp(mo) },
    ...(f.conRepuestos
      ? f.repuestos.map((r) => ({
        titulo: `${r.cantidad > 1 ? `${r.cantidad} × ` : ''}${r.nombre}`,
        detalle: r.referencia?.precio ? `Referencia ${clp(r.referencia.precio)}${r.referencia.tienda ? ` · ${r.referencia.tienda}` : ''}` : 'Precio que indicaste',
        meta: clp((r.precio ?? 0) * r.cantidad),
      }))
      : [{ titulo: 'Repuestos', detalle: 'Solo mano de obra' }]),
    { titulo: 'Total sin IVA', meta: clp(total) },
    { titulo: 'Precio al cliente (IVA 19%)', meta: clp(total * 1.19) },
  ];
  return {
    titulo: f.servicio?.nombre,
    texto: errores.length
      ? `Todavía no se puede guardar: ${errores.join(' ')}`
      : avisos.length
        ? 'Revisa las advertencias. ¿Lo guardo así o cambias algo?'
        : `Los datos son coherentes. ¿${f.ofertaId ? 'Guardo los cambios' : 'Lo creo'} o cambias algo?`,
    filas,
    avisos,
    pasos: ['Revisé campos obligatorios, duplicados y rangos'],
    opciones: [
      ...(errores.length ? [] : [{ etiqueta: f.ofertaId ? 'Guardar cambios' : 'Crear servicio', envia: 'Confirmar' }]),
      { etiqueta: 'Cambiar mano de obra', envia: 'Cambiar mano de obra' },
      { etiqueta: 'Cambiar repuestos', envia: 'Cambiar repuestos' },
      { etiqueta: 'Cambiar vehículo', envia: 'Cambiar vehículo' },
      CANCELAR,
    ],
  };
}

export function leerRepuestos(texto: string): RepuestoBorrador[] {
  return texto
    .split(/,|;|\n| y (?=\S)/i)
    .map((parte) => parte.trim())
    .filter(Boolean)
    .map((parte) => {
      let resto = parte.replace(/^(incluye|lleva|son|los repuestos son)\s+/i, '');
      let cantidad = 1;
      const c = resto.match(/^(\d{1,2})\s*(x\s+)?(?=[a-záéíóúñ])/i);
      if (c && !/^\d+\s*(mil|lucas|k)\b/i.test(resto)) {
        cantidad = Math.max(1, Number(c[1]));
        resto = resto.slice(c[0].length);
      }
      let precio: number | undefined;
      const p = resto.match(/\s*(?:a|por|:|=)?\s*(\$\s?\d[\d.]*(?:\s?(?:mil|lucas|k)\b)?|\d{1,3}(?:\.\d{3})+|\d{4,}|\d+\s?(?:mil|lucas|k)\b)(?:\s*c\/u)?\s*$/i);
      if (p) {
        const monto = leerMonto(p[1]);
        if (monto && monto >= MONTO_MINIMO) {
          precio = monto;
          resto = resto.slice(0, p.index);
        }
      }
      return { nombre: resto.replace(/[.\s]+$/, '').trim(), cantidad, precio };
    })
    .filter((r) => r.nombre.length > 1);
}

/** Toma del mensaje el vehículo, el tipo y la mano de obra que ya vengan escritos. */
async function extraer(f: Flujo, texto: string, puertos: Puertos): Promise<Flujo> {
  const t = plano(texto);
  const sig: Flujo = { ...f };
  if (sig.marca === undefined) {
    if (/\b(multimarca|todas las marcas|cualquier (auto|marca)|todos los (autos|vehiculos))\b/.test(t)) {
      sig.marca = null;
      sig.modelo = null;
    } else {
      const marca = (await puertos.marcas()).find((m) => menciona(texto, m.nombre));
      if (marca) sig.marca = marca;
    }
  }
  if (sig.marca && sig.modelo === undefined) {
    if (/\btodos( los modelos)?\b/.test(t)) sig.modelo = null;
    else {
      const modelos = await puertos.modelos(sig.marca.id);
      const hallados = modelos.filter((m) => menciona(texto, m.nombre)).sort((a, b) => b.nombre.length - a.nombre.length);
      if (hallados[0]) sig.modelo = hallados[0];
    }
  }
  if (/\b(sin repuestos|solo mano de obra)\b/.test(t)) {
    sig.conRepuestos = false;
    sig.repuestos = [];
  } else if (/\bcon repuestos\b/.test(t)) sig.conRepuestos = true;
  const mo = t.match(/mano de obra\s*(?:de|a|en|por|:|=)?\s*(\$?\s?\d[\d.]*(?:\s?(?:mil|lucas|k)\b)?)/);
  if (mo) {
    const monto = leerMonto(mo[1]);
    if (monto && monto >= MONTO_MINIMO && monto <= MONTO_MAXIMO) sig.manoObra = monto;
  }
  return sig;
}

function nombrePedido(texto: string, marca?: Opcion | null, modelo?: Opcion | null): string {
  let t = plano(texto)
    .replace(/mano de obra\s*(de|a|en|por|:|=)?\s*\$?\s?\d[\d.]*(\s?(mil|lucas|k)\b)?/g, ' ')
    .replace(/\b(con|sin) repuestos\b|\bsolo mano de obra\b|\b(multimarca|todas las marcas|todos los modelos)\b/g, ' ')
    .replace(/^.*?\b(crea|crear|creame|creemos|agrega|agregar|agregame|anade|anadir|registra|registrar|suma|sumar|dar de alta|da de alta|configurar)\b/, ' ')
    .replace(/\b(quiero|necesito|un|una|el|nuevo|servicio|llamado|por favor)\b/g, ' ');
  for (const v of [modelo?.nombre, marca?.nombre]) {
    if (v) t = t.replace(plano(v), ' ');
  }
  return t.replace(/\s+/g, ' ').replace(/^(de|para)\s|\s(de|para|en|a)\s*$/g, '').replace(/^[\s,.:]+|[\s,.:]+$/g, '').replace(/\s(para|en)$/, '').trim();
}

async function buscarServicio(f: Flujo, consulta: string, puertos: Puertos): Promise<{ flujo: Flujo; aviso?: string }> {
  const catalogo = await puertos.catalogo();
  const puntuados = catalogo
    .map((s) => ({ s, p: parecido(consulta, s.nombre) }))
    .filter((x) => x.p >= 0.5)
    .sort((a, b) => b.p - a.p || a.s.nombre.length - b.s.nombre.length);
  if (puntuados.length === 0) {
    return { flujo: { ...f, candidatos: undefined }, aviso: `No encontré «${consulta}» en el catálogo de servicios. Prueba con otro nombre.` };
  }
  const unico = puntuados[0].p === 2 || (puntuados.length === 1 && puntuados[0].p === 1);
  if (unico) {
    const s = puntuados[0].s;
    return { flujo: { ...f, candidatos: undefined, servicio: { id: s.id, nombre: s.nombre, requiereRepuestos: s.requiereRepuestos } } };
  }
  return { flujo: { ...f, candidatos: puntuados.slice(0, 5).map((x) => ({ id: x.s.id, nombre: x.s.nombre })) } };
}

/** Pregunta lo que falta; si no falta nada, muestra el resumen validado. */
function continuar(f: Flujo, ofertas: ServicioOferta[], previo?: Partial<Respuesta>): Turno {
  const flujo: Flujo = { ...f, paso: siguientePaso(f) };
  const dup = !flujo.ofertaId && ofertaDuplicada(flujo, ofertas);
  if (dup && flujo.paso !== 'modelo') {
    return {
      flujo: { ...flujo, paso: 'elegir_oferta', ofertasCandidatas: [dup.id] },
      respuesta: {
        texto: `Ya tienes «${flujo.servicio?.nombre}» para ${vehiculoDeOferta(dup)}: ${lineaOferta(dup)}. ¿Lo modificamos?`,
        pasos: ['Comparé con tus servicios configurados'],
        opciones: [{ etiqueta: 'Modificar el existente', envia: 'Modificar el existente' }, { etiqueta: 'Otro vehículo', envia: 'Cambiar vehículo' }, CANCELAR],
      },
    };
  }
  const base = flujo.paso === 'confirmar' ? resumenBorrador(flujo, ofertas) : pregunta(flujo, ofertas);
  return {
    flujo,
    respuesta: {
      ...base,
      ...previo,
      texto: [previo?.texto, base.texto].filter(Boolean).join(' '),
      filas: previo?.filas ?? base.filas,
      pasos: [...(previo?.pasos ?? []), ...(base.pasos ?? [])],
      avisos: [...(previo?.avisos ?? []), ...(base.avisos ?? [])],
    },
  };
}

function flujoDesdeOferta(o: ServicioOferta): Flujo {
  const info = o.repuestos_info ?? [];
  const repuestos: RepuestoBorrador[] = (o.repuestos_seleccionados ?? []).map((sel) => {
    const r = info.find((x) => x.id === sel.id);
    return { id: sel.id, nombre: r?.nombre ?? `Repuesto ${sel.id}`, cantidad: sel.cantidad ?? 1, precio: sel.precio };
  });
  const total = Math.round(Number(o.costo_repuestos_sin_iva) || 0);
  const suma = repuestos.reduce((s, r) => s + (r.precio ?? 0) * r.cantidad, 0);
  // Si el detalle no explica el total guardado, se conserva el total como una sola línea.
  const coherente = repuestos.length > 0 && repuestos.every((r) => r.precio) && Math.abs(suma - total) <= 1;
  const marcaId = marcaIdDe(o);
  const modeloId = modeloIdDe(o);
  return {
    paso: 'que_cambiar',
    ofertaId: o.id,
    servicio: { id: servicioIdDe(o), nombre: o.servicio_info?.nombre ?? 'Servicio' },
    marca: marcaId ? { id: marcaId, nombre: o.marca_vehiculo_info?.nombre ?? '' } : null,
    modelo: modeloId ? { id: modeloId, nombre: o.modelo_vehiculo_info?.nombre ?? '' } : null,
    conRepuestos: o.tipo_servicio === 'con_repuestos',
    repuestos: o.tipo_servicio !== 'con_repuestos'
      ? []
      : coherente
        ? repuestos
        : total > 0 ? [{ nombre: 'Repuestos del servicio', cantidad: 1, precio: total }] : repuestos,
    repuestosDescripcion: o.detalles_adicionales,
    manoObra: Math.round(Number(o.costo_mano_de_obra_sin_iva) || 0),
    busqueda: undefined,
  };
}

async function iniciarCrear(texto: string, puertos: Puertos): Promise<Turno> {
  const ofertas = await puertos.misServicios();
  let f: Flujo = await extraer({ paso: 'servicio', repuestos: [] }, texto, puertos);
  const consulta = nombrePedido(texto, f.marca, f.modelo);
  let aviso: string | undefined;
  if (consulta.length > 2) ({ flujo: f, aviso } = await buscarServicio(f, consulta, puertos));
  return continuar(f, ofertas, {
    texto: aviso ?? (f.servicio ? `Armemos «${f.servicio.nombre}».` : undefined),
    pasos: [`Revisé ${cuantas(ofertas.length)} y el catálogo`],
  });
}

async function iniciarModificar(texto: string, puertos: Puertos): Promise<Turno> {
  const ofertas = await puertos.misServicios();
  const { lista, filtro } = filtrarOfertas(ofertas, texto);
  if (!filtro || lista.length === 0 || lista.length > 6) {
    const base = lista.length === 0 ? ofertas : lista;
    if (base.length === 0) return { flujo: null, respuesta: responderLista(ofertas, texto) };
    return {
      flujo: { paso: 'elegir_oferta', repuestos: [], ofertasCandidatas: base.map((o) => o.id) },
      respuesta: {
        texto: '¿Cuál servicio quieres modificar? Dime su nombre y, si tiene varios, la marca.',
        pasos: [`Revisé ${cuantas(ofertas.length)}`],
        opciones: [...base.slice(0, 6).map((o) => ({ etiqueta: `${o.servicio_info?.nombre} · ${vehiculoDeOferta(o)}`, envia: `#${o.id}` })), CANCELAR],
      },
    };
  }
  if (lista.length > 1) {
    return {
      flujo: { paso: 'elegir_oferta', repuestos: [], ofertasCandidatas: lista.map((o) => o.id) },
      respuesta: {
        texto: 'Hay más de una configuración. ¿Cuál modificamos?',
        opciones: [...lista.map((o) => ({ etiqueta: `${o.servicio_info?.nombre} · ${vehiculoDeOferta(o)}`, envia: `#${o.id}` })), CANCELAR],
      },
    };
  }
  const f = flujoDesdeOferta(lista[0]);
  const mo = plano(texto).match(/\ba\s+(\$?\s?\d[\d.]*(\s?(mil|lucas|k)\b)?)\s*$/);
  const monto = mo ? leerMonto(mo[1]) : null;
  if (monto && monto >= MONTO_MINIMO && /mano de obra/.test(plano(texto))) {
    return continuar({ ...f, manoObra: monto }, ofertas);
  }
  return abrirEdicion(f, ofertas);
}

function abrirEdicion(f: Flujo, ofertas: ServicioOferta[]): Turno {
  const resumen = resumenBorrador(f, ofertas);
  return {
    flujo: { ...f, paso: 'confirmar' },
    respuesta: { ...resumen, texto: 'Así está hoy. Dime qué cambiar.' },
  };
}

function datosServicio(f: Flujo): CrearServicioData {
  const catalogados = f.repuestos.filter((r) => r.id);
  const libres = f.repuestos.filter((r) => !r.id);
  const detalle = f.conRepuestos && libres.length
    ? `Repuestos incluidos: ${libres.map((r) => `${r.cantidad} × ${r.nombre} (${clp(r.precio ?? 0)} c/u)`).join(', ')}`
    : '';
  return {
    servicio: f.servicio!.id,
    tipo_servicio: f.conRepuestos ? 'con_repuestos' : 'sin_repuestos',
    marca_vehiculo_seleccionada: f.marca?.id ?? null,
    modelo_vehiculo_seleccionado: f.modelo?.id ?? null,
    costo_mano_de_obra_sin_iva: f.manoObra!,
    costo_repuestos_sin_iva: totalRepuestos(f),
    repuestos_seleccionados: f.conRepuestos
      ? catalogados.map((r) => ({ id: r.id!, cantidad: r.cantidad, precio: r.precio }))
      : [],
    detalles_adicionales: detalle,
    fotos_urls: [],
    disponible: true,
  };
}

function mensajeError(error: unknown): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (data && typeof data === 'object') {
    const textos = Object.values(data as Record<string, unknown>).flat().filter((v) => typeof v === 'string');
    if (textos.length) return textos.join(' ');
  }
  return 'El servidor no respondió. Revisa tu conexión e intenta otra vez.';
}

async function guardar(f: Flujo, ofertas: ServicioOferta[], puertos: Puertos): Promise<Turno> {
  const { errores } = validarBorrador(f, ofertas);
  if (errores.length) return { flujo: f, respuesta: resumenBorrador(f, ofertas) };
  const datos = datosServicio(f);
  try {
    if (f.ofertaId) {
      const previa = ofertas.find((o) => o.id === f.ofertaId);
      const cambios: Partial<CrearServicioData> = { ...datos };
      // Al editar no se pisan fotos, disponibilidad ni las notas que ya tenía.
      delete cambios.fotos_urls;
      delete cambios.disponible;
      const original = previa && flujoDesdeOferta(previa);
      const mismosRepuestos = !!original
        && original.conRepuestos === f.conRepuestos
        && JSON.stringify(original.repuestos) === JSON.stringify(f.repuestos);
      if (mismosRepuestos) {
        // Sin cambios en repuestos, el servidor conserva su detalle (marca, calidad, notas).
        delete cambios.repuestos_seleccionados;
        delete cambios.costo_repuestos_sin_iva;
        delete cambios.detalles_adicionales;
      } else {
        const anteriores = previa?.repuestos_seleccionados ?? [];
        cambios.repuestos_seleccionados = datos.repuestos_seleccionados?.map((r) => ({
          ...anteriores.find((x) => x.id === r.id),
          ...r,
        }));
        const notas = (previa?.detalles_adicionales ?? '')
          .split('\n')
          .filter((linea) => !linea.startsWith('Repuestos incluidos:'))
          .join('\n')
          .trim();
        cambios.detalles_adicionales = [notas, datos.detalles_adicionales].filter(Boolean).join('\n');
      }
      if (previa) await puertos.actualizar(f.ofertaId, cambios);
      else throw new Error('oferta no encontrada');
    } else {
      await puertos.crear(datos);
    }
  } catch (error) {
    return {
      flujo: f,
      respuesta: {
        texto: `No se guardó: ${mensajeError(error)}`,
        opciones: [{ etiqueta: 'Reintentar', envia: 'Confirmar' }, { etiqueta: 'Cambiar vehículo', envia: 'Cambiar vehículo' }, CANCELAR],
      },
    };
  }
  return {
    flujo: null,
    respuesta: {
      texto: `${f.ofertaId ? 'Guardé los cambios de' : 'Creé'} «${f.servicio!.nombre}». Precio al cliente: ${clp((f.manoObra! + totalRepuestos(f)) * 1.19)} con IVA.`,
      pasos: ['Guardado en el catálogo de tu taller'],
      enlace: { etiqueta: 'Ver mis servicios', ruta: '/mis-servicios' },
      opciones: [
        { etiqueta: 'Modificarlo', envia: `Modificar precio del servicio ${f.servicio!.nombre} ${f.marca?.nombre ?? ''}`.trim() },
        { etiqueta: 'Crear otro', envia: 'Crear un servicio' },
      ],
    },
  };
}

async function conRepuestosDeCatalogo(f: Flujo, nuevos: RepuestoBorrador[], puertos: Puertos): Promise<RepuestoBorrador[]> {
  let catalogo: Opcion[] = [];
  try {
    catalogo = f.servicio ? await puertos.repuestosDeServicio(f.servicio.id) : [];
  } catch {
    /* Sin catálogo de repuestos el nombre queda tal como lo escribió. */
  }
  return nuevos.map((r) => {
    const igual = catalogo.find((c) => parecido(r.nombre, c.nombre) >= 1);
    return igual ? { ...r, id: igual.id, nombre: igual.nombre } : r;
  });
}

async function buscar(f: Flujo, ofertas: ServicioOferta[], puertos: Puertos): Promise<Turno> {
  const vehiculo = f.vehiculoRef
    ?? (f.marca && f.modelo ? { marca: f.marca.nombre, modelo: f.modelo.nombre } : undefined);
  if (!vehiculo) {
    const flujo: Flujo = { ...f, paso: 'vehiculo_ref' };
    return { flujo, respuesta: pregunta(flujo, ofertas) };
  }
  const faltan = f.repuestos.filter((r) => !r.precio).map((r) => r.nombre);
  let referencias: Referencia[];
  try {
    referencias = await puertos.buscarPrecios({ servicio: f.servicio!.nombre, vehiculo, repuestos: faltan });
  } catch (error) {
    return continuar({ ...f, busqueda: 'omitida' }, ofertas, {
      texto: `No pude buscar en internet: ${mensajeError(error)} No voy a inventar precios; dímelos tú.`,
    });
  }
  const repuestos = f.repuestos.map((r) => {
    const ref = referencias.find((x) => parecido(r.nombre, x.nombre) >= 1);
    return ref ? { ...r, referencia: ref } : r;
  });
  const halladas = referencias.filter((r) => r.precio);
  const filas: Fila[] = referencias.map((r) => ({
    titulo: r.nombre,
    detalle: !r.precio
      ? 'Sin resultados'
      : r.origen === 'tienda' ? `Tienda: ${r.tienda || 'en internet'}` : r.origen === 'taller' ? 'De tu historial de precios' : 'Estimado, sin ficha de tienda',
    meta: r.precio ? clp(r.precio) : '—',
    url: r.url || undefined,
    urlEtiqueta: 'Ver ficha',
  }));
  return continuar({ ...f, repuestos, busqueda: 'hecha' }, ofertas, {
    titulo: `Referencias · ${vehiculo.marca} ${vehiculo.modelo}`,
    texto: halladas.length
      ? `Encontré ${halladas.length} de ${faltan.length} precios. Son referencias de compra, tú decides cuánto cobrar.`
      : 'La búsqueda no devolvió precios. No voy a inventarlos.',
    filas,
    pasos: [`Busqué ${faltan.length} ${faltan.length === 1 ? 'repuesto' : 'repuestos'} para ${vehiculo.marca} ${vehiculo.modelo}`],
  });
}

/** Cambios pedidos en cualquier momento («cambia la mano de obra a 40 mil», «quita los discos»). */
async function aplicarCambio(f: Flujo, texto: string, ofertas: ServicioOferta[], puertos: Puertos): Promise<Turno | null> {
  const t = plano(texto);
  const quitar = t.match(/^(quita|quitar|saca|sacar|elimina|eliminar)\s+(el |la |los |las )?(.+)$/);
  if (quitar && f.repuestos.length) {
    const resto = f.repuestos.filter((r) => parecido(quitar[3], r.nombre) < 0.5);
    if (resto.length < f.repuestos.length) return continuar({ ...f, repuestos: resto }, ofertas, { texto: 'Lo quité.' });
  }
  const agregar = t.match(/^(agrega|agregar|anade|anadir|suma|sumar)\s+(el |la |los |las )?(.+)$/);
  if (agregar && f.conRepuestos !== undefined && !/servicio/.test(t)) {
    const nuevos = await conRepuestosDeCatalogo(f, leerRepuestos(texto.replace(/^\S+\s+((el|la|los|las)\s+)?/i, '')), puertos);
    if (nuevos.length) {
      return continuar({ ...f, conRepuestos: true, repuestos: [...f.repuestos, ...nuevos], busqueda: undefined }, ofertas, { texto: 'Agregado.' });
    }
  }
  if (!/^(cambia|cambiar|modifica|modificar|corrige|corregir|el precio de|la mano de obra|mano de obra|sube|baja)\b/.test(t)) return null;
  const conMonto = t.match(/(?:\ba\b|:|=)\s*(\$?\s?\d[\d.]*(\s?(mil|lucas|k)\b)?)\s*$/);
  const monto = conMonto ? leerMonto(conMonto[1]) : null;
  const valido = monto && monto >= MONTO_MINIMO && monto <= MONTO_MAXIMO ? monto : undefined;
  if (/mano de obra/.test(t)) return continuar({ ...f, manoObra: valido }, ofertas);
  if (/vehiculo|marca|modelo|auto\b/.test(t)) {
    const limpio = await extraer({ ...f, marca: undefined, modelo: undefined }, texto, puertos);
    return continuar(limpio, ofertas);
  }
  const linea = f.repuestos.find((r) => parecido(r.nombre, t) > 0 || menciona(t, r.nombre));
  if (linea) {
    const repuestos = f.repuestos.map((r) => (r === linea ? { ...r, precio: valido } : r));
    return continuar({ ...f, repuestos, busqueda: f.busqueda ?? 'omitida' }, ofertas);
  }
  if (/repuesto/.test(t)) {
    return continuar({ ...f, conRepuestos: undefined, repuestos: [], busqueda: undefined }, ofertas);
  }
  if (/\bservicio\b/.test(t) && !f.ofertaId) return continuar({ ...f, servicio: undefined, candidatos: undefined }, ofertas);
  return null;
}

async function avanzar(f: Flujo, texto: string, puertos: Puertos): Promise<Turno> {
  const ofertas = await puertos.misServicios();
  const t = plano(texto);

  if (f.paso === 'elegir_oferta') {
    const candidatas = ofertas.filter((o) => f.ofertasCandidatas?.includes(o.id));
    let elegidas = candidatas;
    const id = t.match(/^#(\d+)/);
    if (id) elegidas = candidatas.filter((o) => o.id === Number(id[1]));
    else if (!/^modificar el existente/.test(t)) {
      if (/cambiar vehiculo/.test(t)) return continuar({ ...f, paso: 'vehiculo', marca: undefined, modelo: undefined }, ofertas);
      elegidas = filtrarOfertas(candidatas, texto).lista;
    }
    if (elegidas.length === 1) return abrirEdicion(flujoDesdeOferta(elegidas[0]), ofertas);
    return { flujo: f, respuesta: { texto: 'No identifiqué cuál. Elige una de la lista o di el nombre y la marca.', opciones: [...candidatas.slice(0, 6).map((o) => ({ etiqueta: `${o.servicio_info?.nombre} · ${vehiculoDeOferta(o)}`, envia: `#${o.id}` })), CANCELAR] } };
  }

  if (f.paso === 'confirmar' && (esSi(texto) || t === 'confirmar' || /^guardar cambios|^crear servicio/.test(t))) {
    return guardar(f, ofertas, puertos);
  }

  const cambio = await aplicarCambio(f, texto, ofertas, puertos);
  if (cambio) return cambio;

  switch (f.paso) {
    case 'servicio':
    case 'elegir_servicio': {
      const elegido = f.candidatos?.find((c) => plano(c.nombre) === t);
      if (elegido) {
        const enCatalogo = (await puertos.catalogo()).find((s) => s.id === elegido.id);
        return continuar({ ...f, candidatos: undefined, servicio: { ...elegido, requiereRepuestos: enCatalogo?.requiereRepuestos } }, ofertas);
      }
      const conDatos = await extraer(f, texto, puertos);
      const { flujo, aviso } = await buscarServicio(conDatos, nombrePedido(texto, conDatos.marca, conDatos.modelo) || texto, puertos);
      return continuar(flujo, ofertas, aviso ? { texto: aviso } : undefined);
    }
    case 'vehiculo': {
      const sig = await extraer(f, texto, puertos);
      return continuar(sig, ofertas, sig.marca === undefined ? { texto: 'No reconozco esa marca entre las que atiende tu taller.' } : undefined);
    }
    case 'modelo': {
      const sig = await extraer(f, texto, puertos);
      return continuar(sig, ofertas, sig.modelo === undefined ? { texto: `No encontré ese modelo de ${f.marca?.nombre}.` } : undefined);
    }
    case 'tipo': {
      const sig = await extraer(f, texto, puertos);
      if (sig.conRepuestos === undefined) {
        if (esSi(texto) || /^incluye/.test(t)) sig.conRepuestos = true;
        else if (esNo(texto)) sig.conRepuestos = false;
      }
      return continuar(sig, ofertas);
    }
    case 'repuestos': {
      const repuestos = await conRepuestosDeCatalogo(f, leerRepuestos(texto), puertos);
      return continuar({ ...f, repuestos, busqueda: undefined }, ofertas);
    }
    case 'buscar':
      if (esSi(texto) || /\bbusca/.test(t) && !esNo(texto)) return buscar(f, ofertas, puertos);
      if (esNo(texto) || /\b(yo|se los|los se)\b/.test(t)) return continuar({ ...f, busqueda: 'omitida' }, ofertas);
      if (leerMonto(texto) !== null) return avanzarPrecios({ ...f, busqueda: 'omitida' }, texto, ofertas);
      return continuar(f, ofertas);
    case 'vehiculo_ref': {
      if (esNo(texto)) return continuar({ ...f, busqueda: 'omitida' }, ofertas);
      const marca = (await puertos.marcas()).find((m) => menciona(texto, m.nombre));
      const anio = Number(texto.match(/\b(19[89]\d|20[0-4]\d)\b/)?.[1]) || undefined;
      const modelo = marca
        ? t.replace(plano(marca.nombre), ' ').replace(/\b(19[89]\d|20[0-4]\d)\b/, ' ').replace(/\b(para|un|una|el|del|de)\b/g, ' ').replace(/\s+/g, ' ').trim()
        : '';
      if (!marca || !modelo) return { flujo: f, respuesta: { ...pregunta(f, ofertas), texto: 'Necesito marca y modelo, por ejemplo «Toyota Yaris 2018».' } };
      return buscar({ ...f, vehiculoRef: { marca: marca.nombre, modelo, anio } }, ofertas, puertos);
    }
    case 'precios':
      return avanzarPrecios(f, texto, ofertas);
    case 'mano_obra': {
      const monto = leerMonto(texto);
      if (monto === null || monto < MONTO_MINIMO || monto > MONTO_MAXIMO) {
        const sugerido = monto && monto < MONTO_MINIMO ? ` ¿Quisiste decir ${clp(monto * 1000)}?` : '';
        return { flujo: f, respuesta: { ...pregunta(f, ofertas), texto: `Necesito un monto en pesos, por ejemplo 35.000.${sugerido}` } };
      }
      return continuar({ ...f, manoObra: monto }, ofertas);
    }
    default:
      return continuar(f, ofertas, { texto: 'No entendí el cambio.' });
  }
}

function avanzarPrecios(f: Flujo, texto: string, ofertas: ServicioOferta[]): Turno {
  const t = plano(texto);
  if (/referencia/.test(t)) {
    const repuestos = f.repuestos.map((r) => (!r.precio && r.referencia?.precio ? { ...r, precio: r.referencia.precio } : r));
    return continuar({ ...f, repuestos }, ofertas);
  }
  const escritos = leerRepuestos(texto).filter((r) => r.precio);
  let usados = 0;
  let repuestos = f.repuestos.map((r) => {
    const match = escritos.find((e) => parecido(e.nombre, r.nombre) >= 0.5);
    if (match) {
      usados += 1;
      return { ...r, precio: match.precio };
    }
    return r;
  });
  if (!usados) {
    const monto = leerMonto(texto);
    const i = f.repuestos.findIndex((r) => !r.precio);
    if (monto === null || monto < MONTO_MINIMO || monto > MONTO_MAXIMO) {
      return { flujo: { ...f, paso: 'precios' }, respuesta: { ...pregunta({ ...f, paso: 'precios' }, ofertas), texto: `Necesito el precio de ${f.repuestos[i]?.nombre} en pesos, por ejemplo 25.000.` } };
    }
    repuestos = f.repuestos.map((r, j) => (j === i ? { ...r, precio: monto } : r));
  }
  return continuar({ ...f, repuestos }, ofertas);
}

async function resolver(estado: EstadoAgente, texto: string, puertos: Puertos, ctx: Contexto): Promise<Turno & { hiloId?: number | null }> {
  const f = estado.flujo;
  const que = intencion(texto);
  const sinPermiso: Respuesta = { texto: 'Tu cuenta puede consultar, pero no tiene permiso para crear ni modificar servicios. Pídeselo al dueño del taller.' };

  if (f && esCancelar(texto)) return { flujo: null, respuesta: { texto: 'Listo, descarté el borrador. No se guardó nada.' } };

  if (que === 'listar') {
    const respuesta = responderLista(await puertos.misServicios(), texto);
    if (f) respuesta.texto = `${respuesta.texto} Tu borrador sigue abierto.`;
    return { flujo: f, respuesta };
  }

  if (f) return avanzar(f, texto, puertos);

  if (que === 'crear' || que === 'modificar') {
    if (!ctx.puedeEditarServicios) return { flujo: null, respuesta: sinPermiso };
    return que === 'crear' ? iniciarCrear(texto, puertos) : iniciarModificar(texto, puertos);
  }

  const libre = await puertos.consultarLibre({ texto, hiloId: estado.hiloId, historial: estado.historial });
  const { hiloId, ...respuesta } = libre;
  return { flujo: null, respuesta, hiloId };
}

export async function responder(
  estado: EstadoAgente,
  texto: string,
  puertos: Puertos,
  ctx: Contexto,
): Promise<{ estado: EstadoAgente; respuesta: Respuesta }> {
  let turno: Turno & { hiloId?: number | null };
  try {
    turno = await resolver(estado, texto, puertos, ctx);
  } catch (error) {
    turno = { flujo: estado.flujo, respuesta: { texto: `No pude consultar tus datos. ${mensajeError(error)}`, opciones: [{ etiqueta: 'Reintentar', envia: texto }] } };
  }
  return {
    estado: {
      flujo: turno.flujo,
      hiloId: turno.hiloId ?? estado.hiloId,
      historial: [...estado.historial, { rol: 'dueno' as const, texto }, { rol: 'agente' as const, texto: turno.respuesta.texto }].slice(-16),
    },
    respuesta: turno.respuesta,
  };
}
