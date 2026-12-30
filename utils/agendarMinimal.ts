import type { DisponibilidadConDuracion } from '@/services/disponibilidadProveedorService';
import { buildGrillaEntre, sumarMinutosAHora } from '@/utils/citaPersonalHorario';
import { parseFechaLocal } from '@/utils/fechaLocal';

export interface BloqueHoraMinimal {
  hora: string; // HH:MM
  ocupada: boolean;
}

export interface DiaMinimal {
  iso: string;
  diaSemana: string;
  numero: string;
  mes: string;
  anio: number;
  disponible: boolean;
}

export const HORAS_BASE_MINIMAL = [
  '09:00',
  '10:30',
  '12:00',
  '15:00',
  '16:30',
  '17:30',
];

const DIAS_CORTO = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_LARGO = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES_LARGO = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatearIsoLocal(fecha: Date): string {
  return `${fecha.getFullYear()}-${pad2(fecha.getMonth() + 1)}-${pad2(fecha.getDate())}`;
}

export function horaCorta(hora: string): string {
  return hora.slice(0, 5);
}

/**
 * Genera 6 días consecutivos a partir de la página de semana (0 = hoy..+5, 1 = +6..+11, etc.)
 * marcando como disponibles los que vengan en diasDisponibles (si el servidor envió lista).
 */
export function generarVentanaDias(
  diasDisponibles: string[] | null,
  pagina: number,
  hoy: Date = new Date(),
): DiaMinimal[] {
  const disponiblesSet = diasDisponibles && diasDisponibles.length > 0
    ? new Set(diasDisponibles)
    : null;

  const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12, 0, 0);
  const offset = Math.max(0, pagina) * 6;
  const resultado: DiaMinimal[] = [];

  for (let i = 0; i < 6; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + offset + i);
    const iso = formatearIsoLocal(d);
    resultado.push({
      iso,
      diaSemana: DIAS_CORTO[d.getDay()],
      numero: String(d.getDate()),
      mes: MESES_LARGO[d.getMonth()],
      anio: d.getFullYear(),
      disponible: disponiblesSet ? disponiblesSet.has(iso) : true,
    });
  }

  return resultado;
}

export function etiquetaMesVentana(dias: DiaMinimal[]): string {
  if (dias.length === 0) return '';
  const primero = dias[0];
  const ultimo = dias[dias.length - 1];
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (primero.mes === ultimo.mes && primero.anio === ultimo.anio) {
    return `${cap(primero.mes)} ${primero.anio}`;
  }
  if (primero.anio === ultimo.anio) {
    return `${cap(primero.mes)} – ${ultimo.mes} ${primero.anio}`;
  }
  return `${cap(primero.mes)} ${primero.anio}`;
}

function dentroDeVentanas(
  inicio: string,
  duracionMinutos: number,
  ventanas: Array<{ hora_inicio: string; hora_fin: string }>,
): boolean {
  const fin = sumarMinutosAHora(inicio, duracionMinutos);
  return ventanas.some((v) => {
    const vIni = horaCorta(v.hora_inicio);
    const vFin = horaCorta(v.hora_fin);
    return inicio >= vIni && fin <= vFin;
  });
}

/**
 * Construye los bloques horarios reales desde la respuesta del backend.
 * Marca como ocupada: true SOLO las horas que el backend indica que no están libres.
 * Nunca inventa horas ocupadas si no hay datos de disponibilidad.
 */
export function construirBloquesHora(
  data: DisponibilidadConDuracion | null,
  duracionMinutos = 60,
): BloqueHoraMinimal[] {
  if (!data) {
    return HORAS_BASE_MINIMAL.map((hora) => ({ hora, ocupada: false }));
  }

  const grillaCruda =
    Array.isArray(data.grilla_horaria) && data.grilla_horaria.length > 0
      ? data.grilla_horaria.map(horaCorta)
      : data.hora_jornada_inicio && data.hora_jornada_fin
        ? buildGrillaEntre(data.hora_jornada_inicio, data.hora_jornada_fin).map(horaCorta)
        : (data.slots_disponibles ?? []).map((s) => horaCorta(s.hora)).filter(Boolean);

  if (grillaCruda.length === 0) {
    if (data.proveedor_disponible === false) return [];
    return HORAS_BASE_MINIMAL.map((hora) => ({ hora, ocupada: false }));
  }

  const unicas = Array.from(new Set(grillaCruda)).sort();
  const enPunto = unicas.filter((h) => h.endsWith(':00'));
  const slotsMostrar = unicas.length > 12 && enPunto.length >= 4 ? enPunto : unicas;

  const tieneSlotsInfo = Array.isArray(data.slots_disponibles);
  const tieneVentanasInfo = Array.isArray(data.ventanas_libres) && data.ventanas_libres.length > 0;
  const libresSet = tieneSlotsInfo
    ? new Set((data.slots_disponibles ?? []).map((s) => horaCorta(s.hora)))
    : null;

  return slotsMostrar.map((hora) => {
    if (data.proveedor_disponible === false) {
      return { hora, ocupada: true };
    }
    if (libresSet && tieneVentanasInfo) {
      const libre = libresSet.has(hora) || dentroDeVentanas(hora, duracionMinutos, data.ventanas_libres!);
      return { hora, ocupada: !libre };
    }
    if (libresSet) {
      return { hora, ocupada: !libresSet.has(hora) };
    }
    if (tieneVentanasInfo) {
      return { hora, ocupada: !dentroDeVentanas(hora, duracionMinutos, data.ventanas_libres!) };
    }
    return { hora, ocupada: false };
  });
}

export function etiquetaBotonConfirmar(fechaIso: string | null, hora: string | null): string {
  if (!fechaIso || !hora) return 'Elige día y hora';
  const d = parseFechaLocal(fechaIso);
  if (!d) return `Confirmar ${horaCorta(hora)}`;
  return `Confirmar ${DIAS_LARGO[d.getDay()]} ${d.getDate()}, ${horaCorta(hora)}`;
}

export function etiquetaSubtituloAgendada(fechaIso: string | null, hora: string | null): string {
  if (!fechaIso) return hora ? horaCorta(hora) : 'Visita confirmada';
  const d = parseFechaLocal(fechaIso);
  if (!d) return hora ? `${fechaIso} · ${horaCorta(hora)}` : fechaIso;
  const diaNombre = DIAS_LARGO[d.getDay()];
  const diaCap = diaNombre.charAt(0).toUpperCase() + diaNombre.slice(1);
  const base = `${diaCap} ${d.getDate()} de ${MESES_LARGO[d.getMonth()]}`;
  return hora ? `${base} · ${horaCorta(hora)}` : base;
}

function escaparIcs(texto: string): string {
  return texto
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function generarContenidoIcs(params: {
  titulo: string;
  descripcion?: string;
  ubicacion?: string;
  fechaIso: string;
  horaInicio: string;
  duracionMinutos: number;
  uid?: string;
}): string {
  const fechaSinGuiones = params.fechaIso.replace(/-/g, '');
  const ini = horaCorta(params.horaInicio);
  const fin = sumarMinutosAHora(ini, Math.max(15, params.duracionMinutos));
  const dtStart = `${fechaSinGuiones}T${ini.replace(':', '')}00`;
  const dtEnd = `${fechaSinGuiones}T${fin.replace(':', '')}00`;
  const uid = params.uid || `mecanimovil-${fechaSinGuiones}-${ini.replace(':', '')}@mecanimovil.cl`;

  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MecaniMovil//Agenda Taller//ES',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART;TZID=America/Santiago:${dtStart}`,
    `DTEND;TZID=America/Santiago:${dtEnd}`,
    `SUMMARY:${escaparIcs(params.titulo)}`,
  ];
  if (params.descripcion) {
    lineas.push(`DESCRIPTION:${escaparIcs(params.descripcion)}`);
  }
  if (params.ubicacion) {
    lineas.push(`LOCATION:${escaparIcs(params.ubicacion)}`);
  }
  lineas.push('END:VEVENT', 'END:VCALENDAR');
  return lineas.join('\r\n');
}

export function descargarIcsWeb(contenido: string, nombreArchivo: string): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  try {
    const blob = new Blob([contenido], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo.endsWith('.ics') ? nombreArchivo : `${nombreArchivo}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}