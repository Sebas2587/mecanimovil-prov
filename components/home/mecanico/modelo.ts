import { nombreServicioCita, type CitaAgendaPersonal } from '@/services/agendaProveedorService';
import type { Orden } from '@/services/ordenesProveedor';
import { ESTADO_OPERATIVO_LABELS, mapOrdenEstadoToOperativo } from '@/utils/estadoOperativo';
import { presentacionCitaTrabajo } from '@/utils/presentacionCitaTrabajo';
import { parseFechaLocal, startOfDay } from '@/utils/fechaLocal';

/** Trabajo asignado al mecánico. No lleva montos: la vista no los necesita. */
export type TrabajoAsignado = {
  key: string;
  origen: { kind: 'orden'; orden: Orden } | { kind: 'cita'; cita: CitaAgendaPersonal };
  titulo: string;
  vehiculo: string;
  patente: string;
  modalidad: 'En taller' | 'A domicilio';
  fecha: Date | null;
  hora: string;
  estado: string;
  enCurso: boolean;
  terminado: boolean;
};

export type ResumenMecanico = {
  hoy: number;
  enCurso: number;
  semana: number;
  actual: TrabajoAsignado | null;
  /** Lo que queda por hacer, sin el trabajo en curso que ya se muestra arriba. */
  pendientes: TrabajoAsignado[];
};

function fechaDe(valor: string | null | undefined): Date | null {
  if (!valor) return null;
  const f = parseFechaLocal(String(valor).split('T')[0]);
  return f && !Number.isNaN(f.getTime()) ? startOfDay(f) : null;
}

const hora5 = (h: string | null | undefined) => (h ? String(h).slice(0, 5) : '');

export function trabajoDeOrden(orden: Orden): TrabajoAsignado {
  const operativo = mapOrdenEstadoToOperativo(orden.estado);
  const v = (orden.vehiculo_detail ?? {}) as { marca?: string; modelo?: string; patente?: string };
  return {
    key: `orden-${orden.id}`,
    origen: { kind: 'orden', orden },
    titulo: orden.lineas?.map((l) => l.servicio_nombre).filter(Boolean).join(', ') || 'Servicio',
    vehiculo: [v.marca, v.modelo].filter(Boolean).join(' '),
    patente: v.patente ?? '',
    modalidad: orden.tipo_servicio === 'domicilio' ? 'A domicilio' : 'En taller',
    fecha: fechaDe(orden.fecha_servicio),
    hora: hora5(orden.hora_servicio),
    estado: ESTADO_OPERATIVO_LABELS[operativo],
    enCurso: operativo === 'en_ejecucion',
    terminado: operativo === 'completado' || operativo === 'cancelado',
  };
}

export function trabajoDeCita(cita: CitaAgendaPersonal): TrabajoAsignado {
  const p = presentacionCitaTrabajo({
    estado: cita.estado,
    estado_operativo: cita.estado_operativo,
    horario_por_confirmar: cita.horario_por_confirmar,
    checklist_estado: cita.checklist_estado,
  });
  const d = (cita.detalle ?? {}) as {
    vehiculo_marca?: string; vehiculo_modelo?: string; vehiculo_patente?: string;
  };
  return {
    key: `cita-${cita.id}`,
    origen: { kind: 'cita', cita },
    titulo: nombreServicioCita(cita),
    vehiculo: [d.vehiculo_marca, d.vehiculo_modelo].filter(Boolean).join(' '),
    patente: d.vehiculo_patente ?? '',
    modalidad: cita.tipo_servicio === 'domicilio' ? 'A domicilio' : 'En taller',
    fecha: fechaDe(cita.fecha_servicio),
    hora: hora5(cita.hora_servicio),
    estado: p.trabajo,
    enCurso: p.trabajo === ESTADO_OPERATIVO_LABELS.en_ejecucion,
    terminado: p.trabajo === 'Completado' || p.trabajo === 'Cancelado',
  };
}

export function resumirTrabajos(trabajos: TrabajoAsignado[], ahora: Date = new Date()): ResumenMecanico {
  const hoy = startOfDay(ahora);
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  const domingo = new Date(lunes);
  domingo.setDate(lunes.getDate() + 6);
  const vigentes = trabajos.filter((t) => t.estado !== 'Cancelado');
  const enCurso = vigentes.filter((t) => t.enCurso);
  const actual = enCurso[0] ?? null;
  const orden = (t: TrabajoAsignado) => `${t.fecha?.getTime() ?? Number.MAX_SAFE_INTEGER}-${t.hora || '99:99'}`;
  return {
    hoy: vigentes.filter((t) => t.fecha?.getTime() === hoy.getTime()).length,
    enCurso: enCurso.length,
    semana: vigentes.filter((t) => t.fecha && t.fecha >= lunes && t.fecha <= domingo).length,
    actual,
    pendientes: vigentes
      .filter((t) => !t.terminado && t.key !== actual?.key)
      .sort((a, b) => orden(a).localeCompare(orden(b))),
  };
}

export function cuandoCorto(t: TrabajoAsignado, ahora: Date = new Date()): string {
  if (!t.fecha) return 'Sin fecha';
  if (t.fecha.getTime() === startOfDay(ahora).getTime()) return t.hora || 'Hoy';
  return t.fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
}
