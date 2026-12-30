import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  estadoCotizacionVista,
  fechaCortaCotizacion,
} from '@/utils/cotizacionPresentacion';
import type { TonoEstadoMinimal } from '@/components/minimal/tokens';

/**
 * Presentación de la lista de cotizaciones en el estilo minimalista.
 * Solo usa datos que el backend entrega; lo que no existe (conteo de aperturas,
 * aprobación parcial) no se deduce ni se inventa.
 */

export type EstadoSeguimiento = {
  etiqueta: string;
  tono: TonoEstadoMinimal;
  /** Requiere acción del taller (borrador, revisión, aceptada sin agendar, por vencer). */
  requiereAccion: boolean;
};

const DIA_MS = 24 * 60 * 60 * 1000;

function fecha(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = iso.includes('T') ? new Date(iso) : new Date(`${iso.slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Vencimiento real: fecha pública de expiración, o envío + días de validez si ambos existen. */
export function vencimientoCotizacion(c: CotizacionCanal): Date | null {
  const publica = fecha(c.fecha_expiracion_publica);
  if (publica) return publica;
  const enviada = fecha(c.enviada_en);
  if (enviada && typeof c.dias_validez === 'number' && c.dias_validez > 0) {
    return new Date(enviada.getTime() + c.dias_validez * DIA_MS);
  }
  return null;
}

export function porVencer(c: CotizacionCanal, ahora: Date = new Date()): boolean {
  if (estadoCotizacionVista(c) !== 'enviada') return false;
  const vence = vencimientoCotizacion(c);
  if (!vence) return false;
  const restante = vence.getTime() - ahora.getTime();
  return restante > 0 && restante <= 2 * DIA_MS;
}

export function estadoSeguimiento(
  c: CotizacionCanal,
  revisionPendiente: boolean,
  ahora: Date = new Date(),
): EstadoSeguimiento {
  const vista = estadoCotizacionVista(c);
  if (vista === 'borrador') {
    return { etiqueta: 'Por revisar', tono: 'parcial', requiereAccion: true };
  }
  if (vista === 'enviada') {
    if (porVencer(c, ahora)) return { etiqueta: 'Por vencer', tono: 'vencer', requiereAccion: true };
    if (revisionPendiente) return { etiqueta: 'Por revisar', tono: 'parcial', requiereAccion: true };
    if (c.visto_en) return { etiqueta: 'Vista sin respuesta', tono: 'vista', requiereAccion: false };
    return { etiqueta: 'Enviada sin abrir', tono: 'enviada', requiereAccion: false };
  }
  if (vista === 'aceptada') return { etiqueta: 'Aprobada', tono: 'ok', requiereAccion: true };
  if (vista === 'agendada') return { etiqueta: 'Agendada', tono: 'agendada', requiereAccion: false };
  if (vista === 'entregada') return { etiqueta: 'Terminada', tono: 'ok', requiereAccion: false };
  if (c.estado === 'expirada') return { etiqueta: 'Vencida', tono: 'rechazada', requiereAccion: false };
  if (c.estado === 'cancelada') return { etiqueta: 'Cancelada', tono: 'borrador', requiereAccion: false };
  return { etiqueta: 'Rechazada', tono: 'rechazada', requiereAccion: false };
}

function inicioDia(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** «hoy», «ayer», «mañana» o fecha corta. */
export function diaRelativo(iso: string | null | undefined, ahora: Date = new Date()): string {
  const d = fecha(iso);
  if (!d) return '';
  const dias = Math.round((inicioDia(d) - inicioDia(ahora)) / DIA_MS);
  if (dias === 0) return 'hoy';
  if (dias === -1) return 'ayer';
  if (dias === 1) return 'mañana';
  return fechaCortaCotizacion(iso);
}

function hora(d: Date): string {
  return d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function detalleSeguimiento(
  c: CotizacionCanal,
  estado: EstadoSeguimiento,
  avisoRevision: string | null,
  ahora: Date = new Date(),
): string {
  const servicio = c.servicio_nombre?.trim() || 'Servicio mecánico';
  const vista = estadoCotizacionVista(c);
  if (vista === 'borrador') return avisoRevision || servicio;
  if (vista === 'enviada') {
    if (estado.etiqueta === 'Por vencer') {
      const vence = vencimientoCotizacion(c);
      const dia = vence ? diaRelativo(vence.toISOString(), ahora) : '';
      return dia ? `Vence ${dia} · sin respuesta` : 'Por vencer · sin respuesta';
    }
    if (avisoRevision) return avisoRevision;
    if (c.visto_en) {
      const v = fecha(c.visto_en);
      const dia = diaRelativo(c.visto_en, ahora);
      return v ? `Vista ${dia}${dia === 'hoy' ? ` ${hora(v)}` : ''}` : servicio;
    }
    const enviada = c.enviada_en || c.actualizado_en;
    const dia = diaRelativo(enviada, ahora);
    return dia ? `Enviada ${dia} · aún no la abre` : 'Aún no la abre';
  }
  if (vista === 'agendada' && c.fecha_agendada) {
    const dia = diaRelativo(c.fecha_agendada, ahora);
    return `Agendada ${dia}${c.hora_agendada ? ` · ${c.hora_agendada.slice(0, 5)}` : ''}`;
  }
  return servicio;
}

export function vehiculoSeguimiento(c: CotizacionCanal): string {
  const nombre = [c.vehiculo_marca, c.vehiculo_modelo].filter(Boolean).join(' ').trim();
  const anio = c.vehiculo_anio ? String(c.vehiculo_anio) : '';
  return [nombre, anio].filter(Boolean).join(' ') || 'Vehículo sin datos';
}

/** «ABCD12» → «ABCD 12», como la placa del diseño. */
export function patenteSeguimiento(patente: string | null | undefined): string {
  const limpia = (patente || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (!limpia) return 'Sin patente';
  if (limpia.length === 6) return `${limpia.slice(0, 4)} ${limpia.slice(4)}`;
  return limpia;
}
