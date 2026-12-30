import {
  resolverManoObraLineas,
  type CotizacionCanal,
} from '@/services/cotizacionCanalService';
import {
  estadoCotizacionVista,
  fechaCortaCotizacion,
  fechaLargaCotizacion,
  type EstadoCotizacionVista,
} from '@/utils/cotizacionPresentacion';
import { cobraAlCliente } from '@/utils/decisionCotizador';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import {
  lecturaTotalServidor,
  precioPresente,
  totalesDesdeLineas,
} from '@/utils/totalesCotizacion';

export type EstadoPasoLinea = 'hecho' | 'actual' | 'pendiente' | 'rechazada';

export interface PasoLineaEstado {
  clave: 'borrador' | 'enviada' | 'aprobada' | 'agendada';
  etiqueta: string;
  estado: EstadoPasoLinea;
}

export interface EventoSeguimiento {
  id: string;
  etiqueta: string;
  detalle: string;
  hecho: boolean;
  tono?: 'ok' | 'neutro' | 'alerta';
}

export interface EncabezadoEstadoDetalle {
  vista: EstadoCotizacionVista;
  titulo: string;
  subtitulo: string;
}

export interface ResumenTarjetaDetalle {
  manoObraMonto: number | null;
  repuestosCantidad: number;
  repuestosMonto: number | null;
  descuentoClp: number;
  totalTexto: string;
  totalesCompletos: boolean;
  sumaParcialTexto: string | null;
}

/**
 * Formatea una fecha ISO en clave humana corta para Chile:
 * «hoy a las 10:24», «ayer a las 18:10» o «28 dic · 10:24».
 */
export function formatearFechaHoraDetalle(
  iso: string | null | undefined,
  ahora: Date = new Date(),
): string {
  if (!iso) return '';
  const fecha = iso.includes('T') ? new Date(iso) : new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(fecha.getTime())) return '';

  const tieneHora = iso.includes('T');
  const hora = tieneHora
    ? fecha.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '';

  const mismoDia = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();

  const ayer = new Date(ahora);
  ayer.setDate(ahora.getDate() - 1);

  if (mismoDia(fecha, ahora)) {
    return hora ? `hoy a las ${hora}` : 'hoy';
  }
  if (mismoDia(fecha, ayer)) {
    return hora ? `ayer a las ${hora}` : 'ayer';
  }
  const diaCorto = fechaCortaCotizacion(iso);
  return hora ? `${diaCorto} · ${hora}` : diaCorto;
}

export function pasosLineaEstado(cotizacion: CotizacionCanal): PasoLineaEstado[] {
  const vista = estadoCotizacionVista(cotizacion);

  if (vista === 'borrador') {
    return [
      { clave: 'borrador', etiqueta: 'Borrador', estado: 'actual' },
      { clave: 'enviada', etiqueta: 'Enviada', estado: 'pendiente' },
      { clave: 'aprobada', etiqueta: 'Aprobada', estado: 'pendiente' },
      { clave: 'agendada', etiqueta: 'Agendada', estado: 'pendiente' },
    ];
  }

  if (vista === 'enviada') {
    return [
      { clave: 'borrador', etiqueta: 'Borrador', estado: 'hecho' },
      { clave: 'enviada', etiqueta: 'Enviada', estado: 'actual' },
      { clave: 'aprobada', etiqueta: 'Aprobada', estado: 'pendiente' },
      { clave: 'agendada', etiqueta: 'Agendada', estado: 'pendiente' },
    ];
  }

  if (vista === 'aceptada') {
    return [
      { clave: 'borrador', etiqueta: 'Borrador', estado: 'hecho' },
      { clave: 'enviada', etiqueta: 'Enviada', estado: 'hecho' },
      { clave: 'aprobada', etiqueta: 'Aprobada', estado: 'actual' },
      { clave: 'agendada', etiqueta: 'Agendada', estado: 'pendiente' },
    ];
  }

  if (vista === 'agendada') {
    return [
      { clave: 'borrador', etiqueta: 'Borrador', estado: 'hecho' },
      { clave: 'enviada', etiqueta: 'Enviada', estado: 'hecho' },
      { clave: 'aprobada', etiqueta: 'Aprobada', estado: 'hecho' },
      { clave: 'agendada', etiqueta: 'Agendada', estado: 'actual' },
    ];
  }

  if (vista === 'entregada') {
    return [
      { clave: 'borrador', etiqueta: 'Borrador', estado: 'hecho' },
      { clave: 'enviada', etiqueta: 'Enviada', estado: 'hecho' },
      { clave: 'aprobada', etiqueta: 'Aprobada', estado: 'hecho' },
      { clave: 'agendada', etiqueta: 'Agendada', estado: 'hecho' },
    ];
  }

  // rechazada | expirada | cancelada
  const etiquetaTerminal =
    cotizacion.estado === 'expirada'
      ? 'Vencida'
      : cotizacion.estado === 'cancelada'
        ? 'Cancelada'
        : 'Rechazada';

  return [
    { clave: 'borrador', etiqueta: 'Borrador', estado: 'hecho' },
    { clave: 'enviada', etiqueta: 'Enviada', estado: cotizacion.enviada_en ? 'hecho' : 'pendiente' },
    { clave: 'aprobada', etiqueta: etiquetaTerminal, estado: 'rechazada' },
    { clave: 'agendada', etiqueta: 'Agendada', estado: 'pendiente' },
  ];
}

export function encabezadoEstadoDetalle(
  cotizacion: CotizacionCanal,
  ahora: Date = new Date(),
): EncabezadoEstadoDetalle {
  const vista = estadoCotizacionVista(cotizacion);

  if (vista === 'borrador') {
    const subtitulo = cotizacion.emision_pendiente || cotizacion.numero_publico
      ? 'Editando actualización · El cliente sigue viendo la versión anterior'
      : 'En edición · Todavía no se envía al cliente';
    return { vista, titulo: 'Borrador', subtitulo };
  }

  if (vista === 'enviada') {
    if (cotizacion.entrega_pendiente_compartir) {
      return {
        vista,
        titulo: 'Enviada',
        subtitulo: 'Lista para compartir por WhatsApp con el cliente',
      };
    }
    if (cotizacion.visto_en) {
      const cuando = formatearFechaHoraDetalle(cotizacion.visto_en, ahora);
      return {
        vista,
        titulo: 'Vista',
        subtitulo: cuando
          ? `Abierta ${cuando} · Esperando respuesta del cliente`
          : 'Abierta por el cliente · Esperando respuesta',
      };
    }
    const cuando = formatearFechaHoraDetalle(cotizacion.enviada_en || cotizacion.creado_en, ahora);
    return {
      vista,
      titulo: 'Enviada',
      subtitulo: cuando
        ? `Enviada ${cuando} · Esperando respuesta del cliente`
        : 'Esperando respuesta del cliente',
    };
  }

  if (vista === 'aceptada') {
    const cuando = formatearFechaHoraDetalle(cotizacion.aceptada_en, ahora);
    return {
      vista,
      titulo: 'Aprobada',
      subtitulo: cuando
        ? `Aprobada ${cuando} · Falta elegir día y hora`
        : 'El cliente aprobó · Falta elegir día y hora',
    };
  }

  if (vista === 'agendada') {
    const fecha = cotizacion.fecha_agendada ? fechaLargaCotizacion(cotizacion.fecha_agendada) : '';
    const hora = cotizacion.hora_agendada ? cotizacion.hora_agendada.slice(0, 5) : '';
    const lugar = cotizacion.modalidad === 'domicilio' ? 'A domicilio' : 'En taller';
    const partes = [fecha, hora, lugar].filter(Boolean);
    return {
      vista,
      titulo: 'Agendada',
      subtitulo: partes.length > 0 ? partes.join(' · ') : 'Visita confirmada',
    };
  }

  if (vista === 'entregada') {
    return {
      vista,
      titulo: 'Terminada',
      subtitulo: 'El trabajo ya fue entregado al cliente',
    };
  }

  const titulo =
    cotizacion.estado === 'expirada'
      ? 'Vencida'
      : cotizacion.estado === 'cancelada'
        ? 'Cancelada'
        : 'Rechazada';
  const cuando = formatearFechaHoraDetalle(
    cotizacion.rechazada_en || cotizacion.actualizado_en,
    ahora,
  );
  return {
    vista,
    titulo,
    subtitulo: cuando ? `Cerrada ${cuando}` : 'Caso cerrado',
  };
}

/**
 * Construye el historial de seguimiento SOLO con datos reales del backend.
 * No inventa conteo de aperturas, aprobación parcial ni recordatorios automáticos.
 */
export function eventosSeguimientoDetalle(
  cotizacion: CotizacionCanal,
  ahora: Date = new Date(),
): EventoSeguimiento[] {
  const vista = estadoCotizacionVista(cotizacion);
  const eventos: EventoSeguimiento[] = [];

  if (cotizacion.creado_en) {
    eventos.push({
      id: 'creada',
      etiqueta: 'Creada',
      detalle: formatearFechaHoraDetalle(cotizacion.creado_en, ahora),
      hecho: true,
      tono: 'neutro',
    });
  }

  if (cotizacion.enviada_en) {
    const canal =
      cotizacion.entrega_via === 'whatsapp_template' || cotizacion.entrega_via === 'sesion_meta'
        ? ' · WhatsApp'
        : cotizacion.entrega_via === 'link_publico'
          ? ' · Enlace'
          : '';
    eventos.push({
      id: 'enviada',
      etiqueta: 'Enviada',
      detalle: `${formatearFechaHoraDetalle(cotizacion.enviada_en, ahora)}${canal}`,
      hecho: true,
      tono: 'neutro',
    });
  } else if (vista === 'borrador') {
    eventos.push({
      id: 'enviada',
      etiqueta: 'Envío al cliente',
      detalle: 'Pendiente',
      hecho: false,
    });
  }

  if (cotizacion.visto_en) {
    eventos.push({
      id: 'vista',
      etiqueta: 'Vista por el cliente',
      detalle: formatearFechaHoraDetalle(cotizacion.visto_en, ahora),
      hecho: true,
      tono: 'neutro',
    });
  } else if (vista === 'enviada') {
    eventos.push({
      id: 'vista',
      etiqueta: 'Vista por el cliente',
      detalle: 'Aún sin abrir',
      hecho: false,
    });
  }

  if (cotizacion.aceptada_en || vista === 'aceptada' || vista === 'agendada' || vista === 'entregada') {
    eventos.push({
      id: 'aceptada',
      etiqueta: 'Aprobada',
      detalle: cotizacion.aceptada_en
        ? formatearFechaHoraDetalle(cotizacion.aceptada_en, ahora)
        : 'Confirmada',
      hecho: true,
      tono: 'ok',
    });
  } else if (vista === 'rechazada') {
    const etiqueta =
      cotizacion.estado === 'expirada'
        ? 'Vencida'
        : cotizacion.estado === 'cancelada'
          ? 'Cancelada'
          : 'Rechazada';
    eventos.push({
      id: 'rechazada',
      etiqueta,
      detalle: cotizacion.rechazada_en
        ? formatearFechaHoraDetalle(cotizacion.rechazada_en, ahora)
        : 'Caso cerrado',
      hecho: true,
      tono: 'alerta',
    });
  }

  if (cotizacion.tiene_horario_agendado || cotizacion.fecha_agendada) {
    const fecha = cotizacion.fecha_agendada ? fechaCortaCotizacion(cotizacion.fecha_agendada) : '';
    const hora = cotizacion.hora_agendada ? cotizacion.hora_agendada.slice(0, 5) : '';
    const detalle = [fecha, hora].filter(Boolean).join(' · ') || 'Horario confirmado';
    eventos.push({
      id: 'agendada',
      etiqueta: 'Agendada',
      detalle,
      hecho: true,
      tono: 'ok',
    });
  } else if (vista === 'aceptada') {
    eventos.push({
      id: 'agendada',
      etiqueta: 'Agendada',
      detalle: 'Falta elegir día y hora',
      hecho: false,
    });
  }

  if (vista === 'entregada') {
    eventos.push({
      id: 'entregada',
      etiqueta: 'Trabajo terminado',
      detalle: 'Entregado',
      hecho: true,
      tono: 'ok',
    });
  }

  return eventos;
}

export function resumenTarjetaDetalle(cotizacion: CotizacionCanal): ResumenTarjetaDetalle {
  const moLineas = resolverManoObraLineas(cotizacion);
  const moIncompleto = moLineas.some((l) => !precioPresente(l.monto_clp));
  const manoObraMonto = moIncompleto
    ? null
    : moLineas.length > 0
      ? moLineas.reduce((acc, l) => acc + Math.round(Number(l.monto_clp)), 0)
      : precioPresente(cotizacion.mano_obra_clp)
        ? Math.round(Number(cotizacion.mano_obra_clp))
        : null;

  const repuestosCobrados = (cotizacion.repuestos ?? []).filter(cobraAlCliente);
  const repIncompleto = repuestosCobrados.some((r) => !precioPresente(r.precio_unitario_clp));
  const repuestosMonto = repIncompleto
    ? null
    : repuestosCobrados.reduce(
      (acc, r) => acc + Math.round(Number(r.precio_unitario_clp)) * Math.max(1, Number(r.cantidad) || 1),
      0,
    );

  const canonLineas = totalesDesdeLineas(cotizacion);
  const canonSrv = lecturaTotalServidor(cotizacion);
  const totalesCompletos = canonLineas.totales_completos && !canonSrv.incompleto;
  const totalValor = totalesCompletos
    ? (canonSrv.total ?? canonLineas.total_clp)
    : null;
  const totalTexto = totalValor == null ? 'Incompleto' : formatearMontoCLP(totalValor);

  const parcial = !totalesCompletos
    ? (canonSrv.parcial ?? canonLineas.total_conocido_parcial_clp)
    : null;
  const sumaParcialTexto =
    !totalesCompletos && parcial != null && parcial > 0
      ? formatearMontoCLP(parcial)
      : null;

  return {
    manoObraMonto,
    repuestosCantidad: repuestosCobrados.length,
    repuestosMonto,
    descuentoClp: Math.max(0, Math.round(Number(cotizacion.descuento_clp) || 0)),
    totalTexto,
    totalesCompletos,
    sumaParcialTexto,
  };
}
