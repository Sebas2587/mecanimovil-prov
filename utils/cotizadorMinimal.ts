import {
  resolverManoObraLineas,
  type CotizacionCanal,
  type ProgresoBusquedaWeb,
  type RepuestoCotizacion,
} from '@/services/cotizacionCanalService';
import type { VehiculoPatenteDatos } from '@/utils/consultaPatente';
import { formatearPatenteIngreso } from '@/utils/consultaPatente';
import {
  cobraAlCliente,
  dudasPendientes,
  esLineaSugerida,
  sugerenciaEstado,
  type DudaCotizador,
} from '@/utils/decisionCotizador';
import { redondearCLP } from '@/utils/formatearMontoCLP';
import { precioPresente } from '@/utils/totalesCotizacion';
import { busquedaWebPendiente, resumenPreciosRepuestos } from '@/utils/cotizacionPreciosWeb';

export type FaseGeneracionMinimal = 'idle' | 'generando' | 'precios' | 'listo';

/**
 * Al elegir un contacto desde Mensajes, nunca borra un vehículo ya cargado.
 * Solo autocompleta la patente del contacto si todavía no hay datos del vehículo.
 */
export function resolverVehiculoAlSeleccionarContacto<T extends VehiculoPatenteDatos>(
  vehiculoActual: T,
  patenteContacto?: string | null,
): { vehiculo: T; patenteDesdeChat: string | null } {
  const yaTieneVehiculo = Boolean(
    vehiculoActual.patente.trim()
    || (vehiculoActual.marca.trim() && vehiculoActual.modelo.trim()),
  );
  if (yaTieneVehiculo) {
    return { vehiculo: vehiculoActual, patenteDesdeChat: null };
  }
  const patente = (patenteContacto || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (patente.length >= 5) {
    return {
      vehiculo: { ...vehiculoActual, patente },
      patenteDesdeChat: patente,
    };
  }
  return { vehiculo: vehiculoActual, patenteDesdeChat: null };
}

/**
 * Convierte el pedido libre del campo tipo chat en servicio_nombre + descripcion_problema
 * para el contrato actual del backend sin exigir dos campos separados.
 */
export function dividirPedidoCotizador(texto: string): {
  servicioNombre: string;
  descripcion: string;
} {
  const limpio = texto.replace(/\r\n/g, '\n').trim();
  if (!limpio) return { servicioNombre: '', descripcion: '' };
  const lineas = limpio
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const primera = lineas[0] || limpio;
  if (primera.length <= 110 && lineas.length === 1) {
    return { servicioNombre: primera, descripcion: '' };
  }
  const servicioNombre = primera.length > 110 ? `${primera.slice(0, 107).trimEnd()}…` : primera;
  return { servicioNombre, descripcion: limpio };
}

/**
 * Una sola línea de estado durante la generación: sin plan ni porcentajes.
 */
export function textoEtapaGeneracion(
  fase: FaseGeneracionMinimal,
  progreso?: ProgresoBusquedaWeb | null,
): string {
  if (fase === 'listo') return 'Verificando la cotización…';
  if (fase === 'precios') {
    const buscando = (progreso?.lineas || []).find((l) => l.estado === 'buscando');
    const nombre = (buscando?.nombre || '').trim();
    if (nombre) return `Buscando precio de ${nombre}…`;
    return 'Buscando precios de repuestos…';
  }
  return 'Interpretando el servicio…';
}

export function resumenPildoraVehiculo(vehiculo: VehiculoPatenteDatos): {
  placa: string;
  detalle: string;
} {
  const placa = formatearPatenteIngreso(vehiculo.patente);
  const partes = [
    [vehiculo.marca.trim(), vehiculo.modelo.trim(), vehiculo.anio.trim()].filter(Boolean).join(' '),
    vehiculo.cilindraje.trim(),
  ].filter(Boolean);
  return {
    placa,
    detalle: partes.join(' · ') || 'Vehículo sin datos',
  };
}

export function resumenPildoraDesdeCotizacion(
  cotizacion: CotizacionCanal | null,
  vehiculo: VehiculoPatenteDatos,
): { placa: string; detalle: string } {
  if (!cotizacion) return resumenPildoraVehiculo(vehiculo);
  const placa = formatearPatenteIngreso(cotizacion.vehiculo_patente || vehiculo.patente);
  const partes = [
    [
      (cotizacion.vehiculo_marca || vehiculo.marca || '').trim(),
      (cotizacion.vehiculo_modelo || vehiculo.modelo || '').trim(),
      String(cotizacion.vehiculo_anio || vehiculo.anio || '').trim(),
    ]
      .filter(Boolean)
      .join(' '),
    (cotizacion.vehiculo_cilindraje || vehiculo.cilindraje || '').trim(),
  ].filter(Boolean);
  return {
    placa,
    detalle: partes.join(' · ') || 'Vehículo sin datos',
  };
}

export function dudasPendientesCotizacion(cotizacion: CotizacionCanal | null): DudaCotizador[] {
  if (!cotizacion) return [];
  return dudasPendientes(cotizacion);
}

export function especificacionesPendientesCotizacion(
  cotizacion: CotizacionCanal | null,
): RepuestoCotizacion[] {
  if (!cotizacion) return [];
  return (cotizacion.repuestos ?? []).filter(
    (r) => Boolean(r.especificacion_pendiente) && cobraAlCliente(r),
  );
}

export function sugerenciasPendientesCotizacion(
  cotizacion: CotizacionCanal | null,
): RepuestoCotizacion[] {
  if (!cotizacion) return [];
  return (cotizacion.repuestos ?? []).filter(
    (r) => esLineaSugerida(r) && sugerenciaEstado(r) === 'pendiente',
  );
}

/**
 * Texto corto para la línea de respaldo bajo el total fijo.
 */
export function textoRespaldoPrecios(
  cotizacion: CotizacionCanal,
  pendientesPrecio: number,
): string {
  if (busquedaWebPendiente(cotizacion)) {
    return 'Actualizando precios de repuestos…';
  }
  const res = resumenPreciosRepuestos(cotizacion);
  if (res.sinTienda > 0) {
    return res.sinTienda === 1
      ? '1 repuesto sin precio aún'
      : `${res.sinTienda} repuestos sin precio aún`;
  }
  if (pendientesPrecio > 0) {
    return pendientesPrecio === 1
      ? '1 línea espera la aprobación del taller para enviar'
      : `${pendientesPrecio} líneas esperan la aprobación del taller para enviar`;
  }
  return 'Precios del taller y repuestos verificados';
}

export function subtotalRepuestoLinea(rep: RepuestoCotizacion): number | null {
  if (!precioPresente(rep.precio_unitario_clp)) return null;
  const unit = redondearCLP(rep.precio_unitario_clp);
  if (unit <= 0) return null;
  const qty = Math.max(1, redondearCLP(rep.cantidad) || 1);
  return unit * qty;
}

export function lineasManoObraEditables(cotizacion: CotizacionCanal) {
  return resolverManoObraLineas(cotizacion).map((l, idx) => ({
    id: String(l.id || `mo-${idx}`),
    nombre: (l.nombre || '').trim() || 'Mano de obra',
    monto_clp: redondearCLP(l.monto_clp),
  }));
}
