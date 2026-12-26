/** Respuestas sobre los servicios configurados y chequeos de coherencia del borrador. */
import type { ServicioOferta } from '@/services/serviciosApi';
import type { Fila, Flujo, Respuesta } from './tipos';
import { clp, menciona, palabras, parecido } from './texto';

const num = (v: unknown) => Math.round(Number(v) || 0);

export const servicioIdDe = (o: ServicioOferta) => o.servicio ?? o.servicio_info?.id;
export const marcaIdDe = (o: ServicioOferta) => o.marca_vehiculo_seleccionada ?? o.marca_vehiculo_info?.id ?? null;
export const modeloIdDe = (o: ServicioOferta) => o.modelo_vehiculo_seleccionado ?? o.modelo_vehiculo_info?.id ?? null;

export const cuantas = (n: number) => `${n} ${n === 1 ? 'configuración de servicio' : 'configuraciones de servicio'}`;

export function vehiculoDeOferta(o: ServicioOferta): string {
  const marca = o.marca_vehiculo_info?.nombre;
  if (!marca) return 'Todas las marcas';
  return o.modelo_vehiculo_info?.nombre ? `${marca} ${o.modelo_vehiculo_info.nombre}` : marca;
}

export function lineaOferta(o: ServicioOferta): string {
  const rep = num(o.costo_repuestos_sin_iva);
  return [
    vehiculoDeOferta(o),
    `mano de obra ${clp(num(o.costo_mano_de_obra_sin_iva))}`,
    o.tipo_servicio === 'con_repuestos' ? `repuestos ${clp(rep)}` : 'sin repuestos',
    o.disponible ? null : 'pausado',
  ].filter(Boolean).join(' · ');
}

/** Filtra por marca o nombre de servicio si el pedido los menciona. */
export function filtrarOfertas(ofertas: ServicioOferta[], texto: string): { lista: ServicioOferta[]; filtro: string } {
  const marcas = [...new Set(ofertas.map((o) => o.marca_vehiculo_info?.nombre).filter(Boolean) as string[])];
  const marca = marcas.find((m) => menciona(texto, m));
  const genericas = new Set(['que', 'cuales', 'servicios', 'servicio', 'tengo', 'mis', 'configurados', 'configurado',
    'muestra', 'muestrame', 'lista', 'ver', 'cuanto', 'cobro', 'cuesta', 'vale', 'precio', 'precios', 'por', 'ofrezco',
    'taller', 'catalogo', 'los', 'esta', 'quiero', 'saber', 'cambia', 'cambiar', 'modifica', 'modificar', 'edita',
    'editar', 'actualiza', 'actualizar', 'sube', 'subir', 'baja', 'bajar', 'valor', 'mano', 'obra', 'favor', 'me',
    'hay', 'activos', 'todos', 'actualmente', 'mi', 'lo', 'el', 'le', 'puedes', 'dime']);
  const claves = palabras(texto).filter((p) => !genericas.has(p) && !/^\d/.test(p) && !(marca && menciona(marca, p)));
  let lista = marca ? ofertas.filter((o) => o.marca_vehiculo_info?.nombre === marca) : ofertas;
  if (claves.length) {
    const consulta = claves.join(' ');
    const puntuadas = lista.map((o) => ({ o, p: parecido(consulta, o.servicio_info?.nombre ?? '') }));
    const mejor = Math.max(0, ...puntuadas.map((x) => x.p));
    lista = mejor >= 0.5 ? puntuadas.filter((x) => x.p === mejor).map((x) => x.o) : [];
  }
  return { lista, filtro: [claves.join(' '), marca].filter(Boolean).join(' · ') };
}

export function responderLista(ofertas: ServicioOferta[], texto: string): Respuesta {
  const pasos = [`Revisé ${cuantas(ofertas.length)}`];
  if (ofertas.length === 0) {
    return { texto: 'Todavía no tienes servicios configurados.', pasos, opciones: [{ etiqueta: 'Crear un servicio', envia: 'Crear un servicio' }] };
  }
  const { lista, filtro } = filtrarOfertas(ofertas, texto);
  if (lista.length === 0) {
    return {
      texto: `No tienes servicios configurados que calcen con «${filtro}».`,
      pasos,
      opciones: [{ etiqueta: 'Ver todos', envia: '¿Qué servicios tengo?' }, { etiqueta: 'Crear un servicio', envia: 'Crear un servicio' }],
    };
  }
  const grupos = new Map<string, ServicioOferta[]>();
  for (const o of lista) {
    const nombre = o.servicio_info?.nombre || 'Servicio';
    grupos.set(nombre, [...(grupos.get(nombre) ?? []), o]);
  }
  const filas: Fila[] = [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([titulo, items]) => {
      const precios = items.map((o) => num(o.precio_publicado_cliente)).filter((p) => p > 0);
      const min = Math.min(...precios);
      const max = Math.max(...precios);
      return {
        titulo,
        detalle: items.map(lineaOferta).join('\n'),
        meta: precios.length ? (min === max ? clp(min) : `${clp(min)} – ${clp(max)}`) : 'sin precio',
      };
    });
  const activos = lista.filter((o) => o.disponible).length;
  return {
    titulo: filtro ? `Servicios: ${filtro}` : 'Tus servicios configurados',
    texto: `${grupos.size} ${grupos.size === 1 ? 'servicio' : 'servicios'} en ${lista.length} ${lista.length === 1 ? 'configuración' : 'configuraciones'} (${activos} ${activos === 1 ? 'activa' : 'activas'}). El valor a la derecha es el precio publicado al cliente.`,
    filas,
    pasos,
    opciones: [{ etiqueta: 'Crear un servicio', envia: 'Crear un servicio' }],
  };
}

export function ofertaDuplicada(flujo: Flujo, ofertas: ServicioOferta[]): ServicioOferta | undefined {
  if (!flujo.servicio || flujo.marca === undefined) return undefined;
  return ofertas.find((o) => o.id !== flujo.ofertaId
    && servicioIdDe(o) === flujo.servicio!.id
    && marcaIdDe(o) === (flujo.marca?.id ?? null)
    && modeloIdDe(o) === (flujo.modelo?.id ?? null));
}

export const totalRepuestos = (flujo: Flujo) =>
  flujo.conRepuestos ? flujo.repuestos.reduce((s, r) => s + (r.precio ?? 0) * r.cantidad, 0) : 0;

function mediana(valores: number[]): number {
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function validarBorrador(flujo: Flujo, ofertas: ServicioOferta[]): { errores: string[]; avisos: string[] } {
  const errores: string[] = [];
  const avisos: string[] = [];
  if (!flujo.servicio) errores.push('Falta el servicio.');
  if (flujo.marca === undefined) errores.push('Falta el vehículo.');
  if (flujo.conRepuestos === undefined) errores.push('Falta saber si incluye repuestos.');
  if (!flujo.manoObra || flujo.manoObra <= 0) errores.push('La mano de obra debe ser mayor a $0.');
  if (flujo.conRepuestos) {
    if (flujo.repuestos.length === 0) errores.push('Dijiste que incluye repuestos, pero no hay ninguno.');
    for (const r of flujo.repuestos) {
      if (!r.precio || r.precio <= 0) errores.push(`Falta el precio de ${r.nombre}.`);
      const ref = r.referencia?.precio;
      if (ref && r.precio && Math.abs(r.precio - ref) / ref > 0.5) {
        avisos.push(`${r.nombre}: tu precio ${clp(r.precio)} difiere más de 50% de la referencia ${clp(ref)}.`);
      }
    }
  } else if (flujo.servicio?.requiereRepuestos) {
    avisos.push('En el catálogo este servicio suele llevar repuestos y lo estás dejando sin ellos.');
  }
  if (ofertaDuplicada(flujo, ofertas)) errores.push('Ya tienes este servicio para ese mismo vehículo.');
  const otras = ofertas
    .filter((o) => o.id !== flujo.ofertaId)
    .map((o) => num(o.costo_mano_de_obra_sin_iva))
    .filter((v) => v > 0);
  if (flujo.manoObra && otras.length >= 3) {
    const m = mediana(otras);
    if (flujo.manoObra > m * 3 || flujo.manoObra < m / 3) {
      avisos.push(`La mano de obra (${clp(flujo.manoObra)}) está muy lejos de lo habitual en tu taller (${clp(m)}).`);
    }
  }
  return { errores, avisos };
}
