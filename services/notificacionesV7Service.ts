export const NOTIFICACIONES_V7_KEY = 'notificaciones-v7';

import api from './api';

export type RolAviso = 'mandante' | 'supervisor' | 'mecanico';

export interface NotificacionServidor {
  id: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  leida: boolean;
  fecha_leida: string | null;
  data: Record<string, unknown> | null;
  fecha_creacion: string;
}

export interface PreferenciasAvisos {
  push_operativo: boolean;
  aviso_enlace_abierto: boolean;
  aviso_aprobacion: boolean;
  aviso_solicitud_hora: boolean;
  aviso_trabajo_extra: boolean;
  aviso_pago: boolean;
  aviso_trabajo_asignado: boolean;
  silencio_activo: boolean;
  silencio_desde: string;
  silencio_hasta: string;
  ocultar_bloqueada: boolean;
  rol?: RolAviso;
  actualizado_en?: string | null;
}

export type CambiosPreferencias = Partial<Omit<PreferenciasAvisos, 'rol' | 'actualizado_en'>>;

export async function listarNotificaciones(): Promise<NotificacionServidor[]> {
  const { data } = await api.get('/usuarios/notificaciones/');
  if (Array.isArray(data)) return data as NotificacionServidor[];
  if (data && Array.isArray(data.results)) return data.results as NotificacionServidor[];
  return [];
}

export async function marcarNotificacionLeida(id: number): Promise<void> {
  await api.post(`/usuarios/notificaciones/${id}/marcar_leida/`);
}

export async function marcarTodasLeidas(): Promise<void> {
  await api.post('/usuarios/notificaciones/marcar_todas_leidas/');
}

export async function obtenerPreferenciasAvisos(): Promise<PreferenciasAvisos> {
  const { data } = await api.get('/usuarios/preferencias-notificacion/');
  return data as PreferenciasAvisos;
}

export async function guardarPreferenciasAvisos(cambios: CambiosPreferencias): Promise<PreferenciasAvisos> {
  const { data } = await api.patch('/usuarios/preferencias-notificacion/', cambios);
  return data as PreferenciasAvisos;
}

export type CategoriaAviso =
  | 'aprobacion'
  | 'hora'
  | 'enlace'
  | 'pago'
  | 'extra'
  | 'asignado'
  | 'rechazo'
  | 'otro';

/** Clasifica un aviso por su `data.type` para elegir ícono y destino. */
export function categoriaAviso(n: Pick<NotificacionServidor, 'tipo' | 'data' | 'titulo'>): CategoriaAviso {
  const t = String((n.data && (n.data.type as string)) || n.tipo || '').toLowerCase();
  const titulo = (n.titulo || '').toLowerCase();
  if (t.includes('asignada_mecanico') || t.includes('asignado')) return 'asignado';
  if (t.includes('enlace') || t.includes('apertura') || titulo.includes('abrió el enlace')) return 'enlace';
  if (t.includes('extra') || t.includes('adicional')) return 'extra';
  if (t.includes('pago') || t.includes('cobro') || t.includes('pagad')) return 'pago';
  if (t.includes('rechaz')) return 'rechazo';
  if (t.includes('cita') || t.includes('agenda') || t.includes('hora')) return 'hora';
  if (t.includes('acept') || t.includes('aprob')) return 'aprobacion';
  return 'otro';
}

/** Ruta del detalle que abre el aviso, o null si no hay destino conocido. */
export function destinoAviso(n: NotificacionServidor, esMecanico: boolean): string | null {
  const d = (n.data ?? {}) as Record<string, unknown>;
  const txt = (k: string) => (d[k] !== undefined && d[k] !== null && d[k] !== '' ? String(d[k]) : null);
  if (esMecanico) {
    if (txt('cita_id')) return `/cita-agenda-personal/${txt('cita_id')}`;
    if (txt('solicitud_id')) return `/solicitud-detalle/${txt('solicitud_id')}`;
    if (txt('orden_id')) return `/orden-detalle/${txt('orden_id')}`;
    return null;
  }
  if (txt('cotizacion_id')) return `/cotizacion-canal/${txt('cotizacion_id')}`;
  if (txt('cita_id')) return `/cita-agenda-personal/${txt('cita_id')}`;
  if (txt('orden_id')) return `/orden-detalle/${txt('orden_id')}`;
  if (categoriaAviso(n) === 'pago') return '/caja-taller';
  return null;
}

export function agruparPorDia<T extends { fecha_creacion: string }>(items: T[], ahora = new Date()): { hoy: T[]; antes: T[] } {
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
  const hoy: T[] = [];
  const antes: T[] = [];
  for (const item of items) {
    const t = new Date(item.fecha_creacion).getTime();
    (Number.isFinite(t) && t >= inicioHoy ? hoy : antes).push(item);
  }
  return { hoy, antes };
}

export function horaAviso(iso: string, ahora = new Date()): string {
  const f = new Date(iso);
  if (!Number.isFinite(f.getTime())) return '';
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
  if (f.getTime() >= inicioHoy) {
    return f.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  if (f.getTime() >= inicioHoy - 86_400_000) return 'Ayer';
  return f.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '');
}
