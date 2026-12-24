import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import type { CitaAgendaPersonal } from '@/services/agendaProveedorService';
import type { PipelineComercialItem } from '@/services/pipelineComercialService';
import { estadoCotizacionVista } from '@/utils/cotizacionPresentacion';
import { parseFechaLocal, startOfDay } from '@/utils/fechaLocal';
import { carrilDeCita } from '@/utils/tableroTaller';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { pasoDeCaso } from '@/utils/pasoComercial';

/** El orden de esta lista es la prioridad en "Todas". */
export const ORDEN_ESTADOS = [
  'revision',
  'pedido',
  'agendar',
  'aceptada',
  'taller',
  'seguir',
  'vista',
  'enviada',
  'rechazada',
] as const;

export type EstadoHoy = (typeof ORDEN_ESTADOS)[number];

export type FiltroHoy = 'todas' | 'revision' | 'vista' | 'aceptada' | 'agendar' | 'rechazada';

export const FILTROS_HOY: ReadonlyArray<{ id: FiltroHoy; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'revision', label: 'Por revisar' },
  { id: 'vista', label: 'Vistas' },
  { id: 'aceptada', label: 'Aceptadas' },
  { id: 'agendar', label: 'Por agendar' },
  { id: 'rechazada', label: 'Rechazadas' },
];

/** Las rechazadas salen de Hoy después de una semana; quedan en Cotizaciones. */
export const DIAS_RECHAZADA_EN_HOY = 7;

export type AccionItem = {
  etiqueta: string;
  detalle: string;
} & (
  | { tipo: 'ruta'; ruta: string }
  | { tipo: 'abrir' }
  | { tipo: 'recordar'; cotizacion: CotizacionCanal }
);

export type ItemHoy = {
  id: string;
  estado: EstadoHoy;
  badge: string;
  hace: string;
  titulo: string;
  vehiculo: string;
  cliente: string;
  monto: string;
  micro: string;
  quePaso: string;
  principal: AccionItem;
  secundarias: AccionItem[];
  /** Solo pipeline y pedidos del marketplace: se abren con el navegador de casos. */
  abrir?: () => void;
};

export type PedidoHoy = {
  id: string;
  titulo: string;
  cliente: string;
  resumen: string;
  abrir: () => void;
};

export type EntradaHoy = {
  cotizaciones: CotizacionCanal[];
  citas: CitaAgendaPersonal[];
  citasListas: boolean;
  filas: PipelineComercialItem[];
  pedidos: PedidoHoy[];
  /** Sin equipo no hay a quién asignar. */
  hayEquipo: boolean;
  abrirCaso: (fila: PipelineComercialItem) => void;
  ahora?: Date;
};

export function haceCuanto(iso: string | null | undefined, ahora: Date): string {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const min = Math.max(0, Math.floor((ahora.getTime() - fecha.getTime()) / 60_000));
  if (min < 1) return 'Recién';
  if (min < 60) return `Hace ${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'Ayer' : `Hace ${dias} días`;
}

function unir(partes: Array<string | null | undefined>): string {
  return partes.map((p) => p?.trim()).filter(Boolean).join(' · ');
}

function monto(valor: number | null | undefined): string {
  return valor != null && valor > 0 ? formatearMontoCLP(valor) : '';
}

function ruta(etiqueta: string, detalle: string, destino: string): AccionItem {
  return { tipo: 'ruta', etiqueta, detalle, ruta: destino };
}

function carril(cita: CitaAgendaPersonal) {
  return carrilDeCita({
    estado: cita.estado,
    horarioPorConfirmar: cita.horario_por_confirmar,
    fecha: cita.fecha_servicio,
    checklistId: cita.checklist_id,
    checklistEstado: cita.checklist_estado,
  });
}

function vehiculoDeCita(cita: CitaAgendaPersonal): string {
  const d = cita.detalle;
  return unir([[d?.vehiculo_marca, d?.vehiculo_modelo].filter(Boolean).join(' '), d?.vehiculo_patente]);
}

function chat(cotizacion: CotizacionCanal): AccionItem[] {
  return cotizacion.conversation
    ? [ruta('Escribir al cliente', 'Abre el chat con el cliente', `/chat-omnicanal?conversationId=${cotizacion.conversation}`)]
    : [];
}

function puedeRecordar(cotizacion: CotizacionCanal): boolean {
  return Boolean(cotizacion.share_url || cotizacion.url_publica) && !cotizacion.entrega_pendiente_compartir;
}

function itemCotizacion(
  cotizacion: CotizacionCanal,
  cita: CitaAgendaPersonal | undefined,
  entrada: EntradaHoy,
  ahora: Date,
): ItemHoy | null {
  const vista = estadoCotizacionVista(cotizacion);
  if (vista === 'entregada') return null;

  const id = cotizacion.id;
  const detalleCot = `/cotizacion-canal/${id}`;
  const citaId = cita?.id ?? cotizacion.cita_personal_id ?? null;
  const verCotizacion = ruta('Ver cotización', 'Líneas, montos y estado', detalleCot);
  const base = {
    id: `cot-${id}`,
    titulo: cotizacion.servicio_nombre?.trim() || 'Cotización',
    vehiculo: unir([
      [cotizacion.vehiculo_marca, cotizacion.vehiculo_modelo].filter(Boolean).join(' '),
      cotizacion.vehiculo_patente,
    ]),
    cliente: cotizacion.cliente_nombre?.trim() || '',
    monto: monto(cotizacion.total_clp),
  };

  if (vista === 'borrador') {
    const pendientes = cotizacion.pendientes_revision?.length ?? 0;
    return {
      ...base,
      estado: 'revision',
      badge: 'Lista para revisión',
      hace: haceCuanto(cotizacion.actualizado_en || cotizacion.creado_en, ahora),
      micro: pendientes > 0 ? `${pendientes} ${pendientes === 1 ? 'punto' : 'puntos'} por revisar` : 'Sin enviar',
      quePaso: 'El borrador está armado; falta que lo revises y lo envíes.',
      principal: ruta('Revisar y enviar', 'Abre el documento', detalleCot),
      secundarias: chat(cotizacion),
    };
  }

  if (vista === 'rechazada') {
    const cuando = cotizacion.rechazada_en || cotizacion.actualizado_en || cotizacion.creado_en;
    const fecha = cuando ? new Date(cuando) : null;
    if (!fecha || ahora.getTime() - fecha.getTime() > DIAS_RECHAZADA_EN_HOY * 86_400_000) return null;
    const badge = cotizacion.estado === 'expirada' ? 'Vencida'
      : cotizacion.estado === 'cancelada' ? 'Cancelada' : 'Rechazada';
    return {
      ...base,
      estado: 'rechazada',
      badge,
      hace: haceCuanto(cuando, ahora),
      micro: badge === 'Vencida' ? 'Pasó la fecha de validez' : 'El caso no continuó',
      quePaso: 'El cliente no siguió con esta cotización.',
      principal: ruta('Ajustar oferta', 'Abre el documento', detalleCot),
      secundarias: chat(cotizacion),
    };
  }

  if (vista === 'enviada') {
    const visto = Boolean(cotizacion.visto_en);
    const recordar: AccionItem[] = puedeRecordar(cotizacion)
      ? [{ tipo: 'recordar', etiqueta: 'Enviar recordatorio', detalle: 'Mensaje por WhatsApp con el enlace', cotizacion }]
      : [];
    const abiertaHace = haceCuanto(cotizacion.visto_en, ahora).toLowerCase();
    return {
      ...base,
      estado: visto ? 'vista' : 'enviada',
      badge: visto ? 'Vista por el cliente' : 'Enviada',
      hace: haceCuanto(cotizacion.enviada_en || cotizacion.actualizado_en, ahora),
      micro: visto ? `Abierta ${abiertaHace}` : 'Todavía no la abre',
      quePaso: visto ? 'El cliente abrió el enlace y no ha respondido.' : 'Enviada; el cliente todavía no la abre.',
      principal: recordar[0] ?? verCotizacion,
      secundarias: [...(recordar.length ? [verCotizacion] : []), ...chat(cotizacion)],
    };
  }

  const porConfirmar = Boolean(cita?.horario_por_confirmar);
  if (vista === 'aceptada' || porConfirmar) {
    const destino = citaId ? `/cita-agenda-personal/${citaId}?agendar=1` : detalleCot;
    return {
      ...base,
      estado: 'agendar',
      badge: 'Lista para agendar',
      hace: haceCuanto(cotizacion.aceptada_en || cotizacion.actualizado_en, ahora),
      micro: 'Aceptada, sin hora',
      quePaso: 'Aprobada; falta fijar día y hora.',
      principal: ruta(porConfirmar ? 'Confirmar hora' : 'Agendar hora', 'Elige día y hora', destino),
      secundarias: [verCotizacion, ...chat(cotizacion)],
    };
  }

  // Agendada: en Hoy solo si falta mecánico. El avance en el taller entra por la cita.
  if (!cita || !entrada.hayEquipo || cita.miembro_taller || carril(cita) !== 'proxima') return null;
  const dia = parseFechaLocal(cita.fecha_servicio);
  if (dia && dia.getTime() < startOfDay(ahora).getTime()) return null;
  return {
    ...base,
    estado: 'aceptada',
    badge: 'Aceptada',
    hace: haceCuanto(cotizacion.aceptada_en || cotizacion.actualizado_en, ahora),
    micro: 'Agendada, sin mecánico',
    quePaso: 'Tiene hora, pero nadie asignado.',
    principal: ruta('Asignar mecánico', 'Desde la ficha de la cita', `/cita-agenda-personal/${cita.id}`),
    secundarias: [verCotizacion, ...chat(cotizacion)],
  };
}

/** Trabajo que ya toca: firma pendiente, en el taller o por iniciar. */
function itemCita(cita: CitaAgendaPersonal, cotizacion: CotizacionCanal | undefined, ahora: Date): ItemHoy | null {
  const c = carril(cita);
  const dia = parseFechaLocal(cita.fecha_servicio);
  const yaToca = !dia || dia.getTime() <= startOfDay(ahora).getTime();
  let badge: string;
  let etiqueta: string;
  if (c === 'esperando_firma') {
    badge = 'Falta la firma';
    etiqueta = 'Pedir la firma';
  } else if (c === 'en_taller') {
    badge = 'En el taller';
    etiqueta = (cita.checklist_estado || '').toUpperCase() === 'PENDIENTE_FIRMA_SUPERVISOR'
      ? 'Revisar servicio'
      : 'Continuar servicio';
  } else if (c === 'sin_registro' || (c === 'proxima' && yaToca)) {
    badge = 'Toca hoy';
    etiqueta = 'Iniciar servicio';
  } else {
    return null;
  }
  return {
    id: `cita-${cita.id}`,
    estado: 'taller',
    badge,
    hace: cita.hora_servicio?.slice(0, 5) ?? '',
    titulo: cita.detalle?.servicio_nombre?.trim() || cotizacion?.servicio_nombre?.trim() || 'Servicio',
    vehiculo: vehiculoDeCita(cita),
    cliente: cita.detalle?.cliente_nombre?.trim() || cotizacion?.cliente_nombre?.trim() || '',
    monto: monto(cotizacion?.total_clp),
    micro: cita.mecanico_nombre?.trim() || '',
    quePaso: badge === 'Falta la firma' ? 'El trabajo está listo y espera la firma.' : 'Hay un servicio que avanzar.',
    principal: ruta(etiqueta, 'Abre la ficha del servicio', `/cita-agenda-personal/${cita.id}`),
    secundarias: cotizacion ? [ruta('Ver cotización', 'Líneas, montos y estado', `/cotizacion-canal/${cotizacion.id}`)] : [],
  };
}

export function construirItemsHoy(entrada: EntradaHoy): ItemHoy[] {
  const ahora = entrada.ahora ?? new Date();
  const items: ItemHoy[] = [];
  const citaPorId = new Map(entrada.citas.map((c) => [c.id, c]));
  const citaPorCotizacion = new Map(
    entrada.citas
      .filter((c) => c.cotizacion_canal_origen_id != null)
      .map((c) => [c.cotizacion_canal_origen_id as number, c]),
  );
  const cotizacionPorCita = new Map<number, CotizacionCanal>();
  const cotizacionesListadas = new Set<number>();

  for (const cotizacion of entrada.cotizaciones) {
    if (!cotizacion.id) continue;
    cotizacionesListadas.add(cotizacion.id);
    const cita = (cotizacion.cita_personal_id ? citaPorId.get(cotizacion.cita_personal_id) : undefined)
      ?? citaPorCotizacion.get(cotizacion.id);
    if (cita) cotizacionPorCita.set(cita.id, cotizacion);
    const item = itemCotizacion(cotizacion, cita, entrada, ahora);
    if (item) items.push(item);
  }

  if (entrada.citasListas) {
    for (const cita of entrada.citas) {
      if (cita.horario_por_confirmar) continue;
      const item = itemCita(cita, cotizacionPorCita.get(cita.id), ahora);
      // Una cita sin mecánico que ya toca se muestra una sola vez, como trabajo.
      if (!item) continue;
      const repetido = items.findIndex((i) => i.id === `cot-${cotizacionPorCita.get(cita.id)?.id}`);
      if (repetido >= 0) items.splice(repetido, 1);
      items.push(item);
    }
  }

  // Casos del pipeline que no son una cotización ya listada (solicitudes, ofertas, órdenes).
  for (const fila of entrada.filas) {
    if (fila.cotizacion_id && cotizacionesListadas.has(fila.cotizacion_id)) continue;
    const paso = pasoDeCaso(fila);
    const demorada = paso === 'esperando'
      && (fila.estado_normalizado === 'cotizacion_enviada' || fila.estado_normalizado === 'en_negociacion')
      && Boolean(fila.esperando_respuesta_24h || fila.demorado_48h);
    if (paso !== 'por_agendar' && paso !== 'por_enviar' && !demorada) continue;
    const [estado, badge, etiqueta] = paso === 'por_agendar'
      ? (['agendar', 'Lista para agendar', 'Agendar hora'] as const)
      : paso === 'por_enviar'
        ? (['revision', 'Lista para revisión', 'Revisar y enviar'] as const)
        : (['seguir', 'Sin respuesta', 'Dar seguimiento'] as const);
    const abrir = () => entrada.abrirCaso(fila);
    items.push({
      id: `caso-${fila.tipo_entidad}-${fila.entidad_id}`,
      estado,
      badge,
      hace: haceCuanto(fila.fecha_referencia, ahora),
      titulo: fila.servicio_resumen?.trim() || 'Solicitud',
      vehiculo: fila.vehiculo_resumen?.trim() || '',
      cliente: fila.cliente_nombre?.trim() || '',
      monto: monto(fila.monto_clp),
      micro: fila.cliente_nombre?.trim() || '',
      quePaso: 'Este caso necesita una acción tuya.',
      principal: { tipo: 'abrir', etiqueta, detalle: 'Abre el caso' },
      secundarias: [],
      abrir,
    });
  }

  for (const pedido of entrada.pedidos) {
    items.push({
      id: pedido.id,
      estado: 'pedido',
      badge: 'Pedido nuevo',
      hace: '',
      titulo: pedido.titulo,
      vehiculo: pedido.resumen,
      cliente: pedido.cliente,
      monto: '',
      micro: pedido.cliente,
      quePaso: 'Un cliente te pide este servicio.',
      principal: { tipo: 'abrir', etiqueta: 'Aceptar pedido', detalle: 'Abre el pedido' },
      secundarias: [],
      abrir: pedido.abrir,
    });
  }

  const orden = new Map<EstadoHoy, number>(ORDEN_ESTADOS.map((e, i) => [e, i]));
  return items.sort((a, b) => orden.get(a.estado)! - orden.get(b.estado)!);
}

export function filtrarItems(items: ItemHoy[], filtro: FiltroHoy, texto = ''): ItemHoy[] {
  const q = texto.trim().toLowerCase();
  return items.filter((item) => {
    if (filtro !== 'todas' && item.estado !== filtro) return false;
    if (!q) return true;
    return [item.titulo, item.vehiculo, item.cliente].join(' ').toLowerCase().includes(q);
  });
}

/** Citas de hoy que siguen en el tablero, por hora. */
export function agendaDeHoy(citas: CitaAgendaPersonal[], ahora = new Date()): CitaAgendaPersonal[] {
  const hoy = startOfDay(ahora).getTime();
  return citas
    .filter((cita) => {
      const dia = parseFechaLocal(cita.fecha_servicio);
      return !cita.horario_por_confirmar && dia != null && startOfDay(dia).getTime() === hoy && carril(cita) !== 'fuera';
    })
    .sort((a, b) => (a.hora_servicio || '').localeCompare(b.hora_servicio || ''));
}

export function citasEnAgenda(citas: CitaAgendaPersonal[]): number {
  return citas.filter((cita) => carril(cita) !== 'fuera').length;
}
