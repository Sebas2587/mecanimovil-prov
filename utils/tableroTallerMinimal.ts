import type { CitaAgendaPersonal } from '@/services/agendaProveedorService';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import type { FuenteDesglose } from '@/utils/desgloseCotizacionMinimal';
import type { TonoEstadoMinimal } from '@/components/minimal/tokens';

export type EtapaTablero = 'recibido' | 'en_trabajo' | 'esperando' | 'listo';

export type ItemTableroTaller = {
  id: number;
  cita: CitaAgendaPersonal;
  etapa: EtapaTablero;
  patente: string;
  vehiculo: string;
  servicio: string;
  cliente: string;
  tiempoTexto: string;
  motivoEspera: string | null;
  mecanico: string | null;
};

export type GrupoTableroTaller = {
  etapa: EtapaTablero;
  titulo: string;
  tono: TonoEstadoMinimal;
  items: ItemTableroTaller[];
};

const TITULO_ETAPA: Record<EtapaTablero, string> = {
  recibido: 'Recibido',
  en_trabajo: 'En trabajo',
  esperando: 'Esperando',
  listo: 'Listo',
};

const TONO_ETAPA: Record<EtapaTablero, TonoEstadoMinimal> = {
  recibido: 'borrador',
  en_trabajo: 'enviada',
  esperando: 'parcial',
  listo: 'ok',
};

export const ORDEN_ETAPAS: EtapaTablero[] = ['recibido', 'en_trabajo', 'esperando', 'listo'];

/**
 * Clasifica una cita en las 4 etapas del tablero del taller.
 * Nota: el backend aún no expone un estado específico «esperando repuesto»;
 * hoy «Esperando» agrupa aprobación de extra, revisión de supervisor, firma
 * del cliente u horario por confirmar.
 */
export function etapaDeCita(cita: CitaAgendaPersonal): { etapa: EtapaTablero; motivoEspera: string | null } {
  const ch = (cita.checklist_estado || '').toUpperCase();
  const op = (cita.estado_operativo || '').toLowerCase();

  if (cita.estado === 'cerrada' || ch === 'COMPLETADO' || op === 'completado') {
    return { etapa: 'listo', motivoEspera: null };
  }

  const tieneAdicionalPendiente = Boolean(
    cita.cotizacion_adicional_pendiente_id
    || (cita.cotizaciones_adicionales || []).some((a) => a.estado === 'enviada' || a.estado === 'borrador'),
  );
  if (tieneAdicionalPendiente) {
    return { etapa: 'esperando', motivoEspera: 'Aprobación' };
  }
  if (ch === 'PENDIENTE_FIRMA_SUPERVISOR') {
    return { etapa: 'esperando', motivoEspera: 'Revisión' };
  }
  if (ch === 'PENDIENTE_FIRMA_CLIENTE') {
    return { etapa: 'esperando', motivoEspera: 'Firma' };
  }
  if (cita.horario_por_confirmar) {
    return { etapa: 'esperando', motivoEspera: 'Horario' };
  }

  if (ch === 'EN_PROGRESO' || ch === 'PAUSADO' || op === 'en_ejecucion') {
    return { etapa: 'en_trabajo', motivoEspera: null };
  }

  return { etapa: 'recibido', motivoEspera: null };
}

export function formatearDuracionCorta(minutos: number): string {
  const m = Math.max(0, Math.round(minutos));
  if (m < 1) return 'Recién';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const resto = m % 60;
  if (h >= 24) {
    const dias = Math.floor(h / 24);
    return dias === 1 ? '1 día' : `${dias} días`;
  }
  return resto > 0 ? `${h} h ${resto} min` : `${h} h`;
}

export function tiempoEnEtapaCita(
  cita: CitaAgendaPersonal,
  etapa: EtapaTablero,
  ahora: Date = new Date(),
): string {
  if (etapa === 'en_trabajo' && typeof cita.checklist_minutos_transcurridos === 'number' && cita.checklist_minutos_transcurridos >= 0) {
    return formatearDuracionCorta(cita.checklist_minutos_transcurridos);
  }
  const refIso =
    etapa === 'en_trabajo'
      ? (cita.checklist_fecha_inicio || cita.fecha_actualizacion || cita.fecha_creacion)
      : etapa === 'listo'
        ? (cita.cerrada_en || cita.fecha_actualizacion)
        : (cita.fecha_actualizacion || cita.fecha_creacion);

  if (refIso) {
    const ms = Date.parse(refIso);
    if (Number.isFinite(ms)) {
      const diffMin = Math.max(0, Math.round((ahora.getTime() - ms) / 60_000));
      const corta = formatearDuracionCorta(diffMin);
      if (etapa === 'recibido' || etapa === 'listo') {
        return corta === 'Recién' ? 'Recién' : `Hace ${corta}`;
      }
      return corta;
    }
  }
  if (cita.hora_servicio) {
    return String(cita.hora_servicio).slice(0, 5);
  }
  return '';
}

export function vehiculoCortoCita(cita: CitaAgendaPersonal): string {
  const d = cita.detalle;
  const base = [d?.vehiculo_marca, d?.vehiculo_modelo].filter(Boolean).join(' ').trim();
  return base || 'Vehículo';
}

export function vehiculoCompletoCita(cita: CitaAgendaPersonal): string {
  const d = cita.detalle;
  const base = [d?.vehiculo_marca, d?.vehiculo_modelo, d?.vehiculo_anio].filter(Boolean).join(' ').trim();
  return base || 'Vehículo';
}

export function construirTableroTaller(
  citas: CitaAgendaPersonal[],
  ahora: Date = new Date(),
): GrupoTableroTaller[] {
  const porEtapa: Record<EtapaTablero, ItemTableroTaller[]> = {
    recibido: [],
    en_trabajo: [],
    esperando: [],
    listo: [],
  };

  for (const cita of citas) {
    if (cita.estado === 'cancelada') continue;
    const { etapa, motivoEspera } = etapaDeCita(cita);
    const tiempo = tiempoEnEtapaCita(cita, etapa, ahora);
    const subtitulo = motivoEspera && tiempo ? `${motivoEspera} · ${tiempo}` : (motivoEspera || tiempo);
    porEtapa[etapa].push({
      id: cita.id,
      cita,
      etapa,
      patente: (cita.detalle?.vehiculo_patente || '').trim().toUpperCase(),
      vehiculo: vehiculoCortoCita(cita),
      servicio: (cita.detalle?.servicio_nombre_resuelto || cita.detalle?.servicio_nombre || 'Servicio').trim(),
      cliente: (cita.detalle?.cliente_nombre || '').trim(),
      tiempoTexto: subtitulo,
      motivoEspera,
      mecanico: cita.mecanico_nombre?.trim() || null,
    });
  }

  return ORDEN_ETAPAS.map((etapa) => ({
    etapa,
    titulo: TITULO_ETAPA[etapa],
    tono: TONO_ETAPA[etapa],
    items: porEtapa[etapa],
  }));
}

export function filtrarTableroTaller(
  grupos: GrupoTableroTaller[],
  busqueda: string,
): GrupoTableroTaller[] {
  const q = busqueda.trim().toLowerCase();
  if (!q) return grupos;
  return grupos.map((g) => ({
    ...g,
    items: g.items.filter((it) =>
      it.patente.toLowerCase().includes(q)
      || it.vehiculo.toLowerCase().includes(q)
      || it.cliente.toLowerCase().includes(q)
      || it.servicio.toLowerCase().includes(q)
      || (it.mecanico || '').toLowerCase().includes(q),
    ),
  }));
}

/**
 * Adapta una cita (y su cotización origen, si existe) al formato de
 * DesgloseCotizacionMinimal para reutilizar exactamente el mismo desglose
 * (ítems desplegables, descuento con alcance, neto, IVA 19% incluido y total).
 */
export function fuenteDesgloseDesdeCita(
  cita: CitaAgendaPersonal,
  cotizacionOrigen?: CotizacionCanal | null,
): FuenteDesglose | null {
  if (cotizacionOrigen) {
    // Si hay servicios adicionales aceptados en la misma visita, sumarlos como líneas reales.
    const extras = (cita.resumen_economico?.servicios_secundarios || []).filter(
      (s) => s.estado === 'aceptada' && s.ejecucion_adicional === 'misma_visita',
    );
    if (extras.length === 0) return cotizacionOrigen;
    const moExtra = extras
      .filter((e) => (e.mano_obra_clp || 0) > 0)
      .map((e) => ({
        id: `extra-mo-${e.cotizacion_id}`,
        nombre: `${e.servicio_nombre} (extra)`,
        monto_clp: Math.round(e.mano_obra_clp || 0),
      }));
    const repExtra = extras
      .filter((e) => (e.costo_repuestos_clp || 0) > 0)
      .map((e) => ({
        id: `extra-rep-${e.cotizacion_id}`,
        nombre: `Repuestos · ${e.servicio_nombre}`,
        cantidad: 1,
        precio_unitario_clp: Math.round(e.costo_repuestos_clp || 0),
      }));
    return {
      ...cotizacionOrigen,
      mano_obra_lineas: [...(cotizacionOrigen.mano_obra_lineas || []), ...moExtra],
      repuestos: [...(cotizacionOrigen.repuestos || []), ...repExtra],
    };
  }

  const r = cita.resumen_economico;
  if (!r) {
    const ref = Number(cita.detalle?.precio_referencia);
    if (!Number.isFinite(ref) || ref <= 0) return null;
    return {
      id: cita.id,
      conversation: cita.conversation_id ?? null,
      estado: 'aceptada',
      modalidad: cita.tipo_servicio === 'domicilio' ? 'domicilio' : 'taller',
      servicio_nombre: cita.detalle?.servicio_nombre_resuelto || cita.detalle?.servicio_nombre || 'Servicio',
      mano_obra_clp: Math.round(ref),
      mano_obra_lineas: [
        {
          id: `cita-mo-${cita.id}`,
          nombre: cita.detalle?.servicio_nombre_resuelto || cita.detalle?.servicio_nombre || 'Servicio',
          monto_clp: Math.round(ref),
        },
      ],
      repuestos: [],
      costo_repuestos_clp: 0,
      total_clp: Math.round(ref),
      totales_completos: true,
      precios_iva: 'incluido',
    } as unknown as FuenteDesglose;
  }

  const moLineas = (r.servicios_lineas || []).length > 0
    ? r.servicios_lineas.map((l, i) => ({
        id: `mo-${i}`,
        nombre: l.nombre || 'Mano de obra',
        monto_clp: Math.round(l.monto_clp || 0),
      }))
    : r.mano_obra_clp > 0
      ? [{ id: 'mo-0', nombre: r.servicio_nombre || 'Mano de obra', monto_clp: Math.round(r.mano_obra_clp) }]
      : [];

  const repuestos = (r.repuestos || []).map((rep, i) => ({
    id: `rp-${i}`,
    nombre: rep.nombre || 'Repuesto',
    cantidad: Math.max(1, Math.round(rep.cantidad || 1)),
    precio_unitario_clp: Math.round(rep.precio_unitario_clp || 0),
  }));

  const extras = (r.servicios_secundarios || []).filter(
    (s) => s.estado === 'aceptada' && s.ejecucion_adicional === 'misma_visita',
  );
  for (const e of extras) {
    if ((e.mano_obra_clp || 0) > 0) {
      moLineas.push({
        id: `extra-mo-${e.cotizacion_id}`,
        nombre: `${e.servicio_nombre} (extra)`,
        monto_clp: Math.round(e.mano_obra_clp),
      });
    }
    if ((e.costo_repuestos_clp || 0) > 0) {
      repuestos.push({
        id: `extra-rep-${e.cotizacion_id}`,
        nombre: `Repuestos · ${e.servicio_nombre}`,
        cantidad: 1,
        precio_unitario_clp: Math.round(e.costo_repuestos_clp),
      });
    }
  }

  const totalFinal = r.total_visita_clp ?? r.total_clp;
  return {
    id: r.cotizacion_id ?? cita.id,
    conversation: cita.conversation_id ?? null,
    estado: 'aceptada',
    modalidad: cita.tipo_servicio === 'domicilio' ? 'domicilio' : 'taller',
    servicio_nombre: r.servicio_nombre || cita.detalle?.servicio_nombre || 'Servicio',
    mano_obra_clp: Math.round(r.mano_obra_clp || 0),
    mano_obra_lineas: moLineas,
    repuestos,
    costo_repuestos_clp: Math.round(r.costo_repuestos_clp || 0),
    total_clp: Math.round(totalFinal || 0),
    totales_completos: true,
    precios_iva: r.precios_iva_incluido === false ? 'excluido' : 'incluido',
  } as unknown as FuenteDesglose;
}
