import {
  resolverManoObraLineas,
  type CotizacionCanal,
} from '@/services/cotizacionCanalService';
import { cobraAlCliente } from '@/utils/decisionCotizador';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import {
  lecturaTotalServidor,
  precioPresente,
  totalesDesdeLineas,
} from '@/utils/totalesCotizacion';

export type ItemDesglose = {
  id: string;
  nombre: string;
  detalle?: string;
  monto: number | null;
  nota?: string;
};

export type GrupoDesglose = {
  id: 'mano_obra' | 'repuestos' | 'sugeridos';
  titulo: string;
  items: ItemDesglose[];
  /** Null si falta el precio de algún ítem del grupo. */
  subtotal: number | null;
  cantidad: number;
};

export type DesglosePrecio = {
  grupos: GrupoDesglose[];
  manoObra: number | null;
  repuestos: number | null;
  /** Mano de obra + repuestos antes del descuento. Null si falta algún precio. */
  subtotal: number | null;
  descuentoClp: number;
  descuentoEtiqueta: string | null;
  total: number | null;
  totalTexto: string;
  parcialTexto: string | null;
  completos: boolean;
  ivaIncluido: boolean;
  /** Neto e IVA 19% derivados del total (informativo, igual que el editor completo). */
  neto: number | null;
  iva: number | null;
  recargoDomicilioIncluido: number | null;
};

function entero(v: unknown): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function pctTexto(v: unknown): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

/** Misma regla que el backend: alcance distinto de «total» se trata como mano de obra. */
export function alcanceDescuento(alcance: string | null | undefined): 'mano_obra' | 'total' {
  return alcance === 'total' ? 'total' : 'mano_obra';
}

export type FuenteDesglose = CotizacionCanal & { descuento_etiqueta?: string | null };

/**
 * Tipo de descuento efectivo. Si la fuente no trae el tipo (vista previa pública
 * antigua), se deduce de la etiqueta del backend: «Descuento 10% sobre …» es
 * porcentaje; «Descuento $5.000 sobre …» es monto.
 */
export function tipoDescuentoEfectivo(c: FuenteDesglose): '' | 'monto' | 'porcentaje' {
  const tipo = (c.descuento_tipo || '').trim();
  if (tipo === 'monto' || tipo === 'porcentaje') return tipo;
  if (entero(c.descuento_clp) <= 0) return '';
  const et = (c.descuento_etiqueta || '').toLowerCase();
  if (/\d\s*%/.test(et)) return 'porcentaje';
  return 'monto';
}

function valorDescuentoEfectivo(c: FuenteDesglose): number {
  const tipo = (c.descuento_tipo || '').trim();
  if (tipo === 'monto' || tipo === 'porcentaje') return Number(c.descuento_valor || 0);
  if (tipoDescuentoEfectivo(c) === 'porcentaje') {
    const m = (c.descuento_etiqueta || '').match(/(\d+(?:[.,]\d+)?)\s*%/);
    return m ? Number(m[1].replace(',', '.')) : 0;
  }
  return entero(c.descuento_clp);
}

function alcanceDescuentoEfectivo(c: FuenteDesglose): 'mano_obra' | 'total' {
  if (c.descuento_alcance) return alcanceDescuento(c.descuento_alcance);
  const et = (c.descuento_etiqueta || '').toLowerCase();
  if (et.includes('total')) return 'total';
  return 'mano_obra';
}

export function etiquetaDescuentoDesglose(c: FuenteDesglose, descuentoClp: number): string | null {
  if (descuentoClp <= 0) return null;
  const tipo = (c.descuento_tipo || '').trim();
  const alcance = alcanceDescuento(c.descuento_alcance) === 'total' ? 'servicio completo' : 'solo mano de obra';
  if (tipo === 'porcentaje') return `Descuento ${pctTexto(c.descuento_valor)}% · ${alcance}`;
  if (tipo === 'monto') return `Descuento · ${alcance}`;
  // La vista previa pública no siempre trae el tipo: su etiqueta sí indica el alcance.
  const et = (c.descuento_etiqueta || '').toLowerCase();
  const pct = et.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const prefijo = pct ? 'Descuento ' + pct[1] + '% · ' : 'Descuento · ';
  if (et.includes('mano de obra')) return prefijo + 'solo mano de obra';
  if (et.includes('total')) return prefijo + 'servicio completo';
  return 'Descuento';
}

export function gruposDesgloseCotizacion(c: FuenteDesglose): GrupoDesglose[] {
  const mo = resolverManoObraLineas(c);
  const moItems: ItemDesglose[] = mo.map((l, i) => ({
    id: `mo-${l.id || i}`,
    nombre: (l.nombre || '').trim() || 'Mano de obra',
    monto: precioPresente(l.monto_clp) ? entero(l.monto_clp) : null,
  }));
  const moFalta = moItems.some((it) => it.monto == null);
  const grupos: GrupoDesglose[] = [];
  if (moItems.length > 0) {
    grupos.push({
      id: 'mano_obra',
      titulo: 'Mano de obra',
      items: moItems,
      subtotal: moFalta ? null : moItems.reduce((a, it) => a + (it.monto || 0), 0),
      cantidad: moItems.length,
    });
  }

  const reps = c.repuestos ?? [];
  const cobrados = reps.filter((r) => cobraAlCliente(r));
  const repItems: ItemDesglose[] = cobrados.map((r, i) => {
    const cantidad = Math.max(1, entero(r.cantidad) || 1);
    const precio = precioPresente(r.precio_unitario_clp) ? entero(r.precio_unitario_clp) : null;
    return {
      id: `rp-${r.id || i}`,
      nombre: (r.nombre || '').trim() || 'Repuesto',
      detalle: cantidad === 1 ? '1 unidad' : `${cantidad} unidades`,
      monto: precio == null ? null : precio * cantidad,
    };
  });
  if (repItems.length > 0) {
    const falta = repItems.some((it) => it.monto == null);
    grupos.push({
      id: 'repuestos',
      titulo: 'Repuestos',
      items: repItems,
      subtotal: falta ? null : repItems.reduce((a, it) => a + (it.monto || 0), 0),
      cantidad: repItems.length,
    });
  }

  const sugeridos = reps.filter((r) => !cobraAlCliente(r));
  if (sugeridos.length > 0) {
    grupos.push({
      id: 'sugeridos',
      titulo: 'Sugeridos no cobrados',
      items: sugeridos.map((r, i) => ({
        id: `sg-${r.id || i}`,
        nombre: (r.nombre || '').trim() || 'Repuesto',
        monto: null,
        nota: 'No se cobra',
      })),
      subtotal: 0,
      cantidad: sugeridos.length,
    });
  }
  return grupos;
}

export function desglosePrecioCotizacion(c: FuenteDesglose): DesglosePrecio {
  const grupos = gruposDesgloseCotizacion(c);
  const lineas = totalesDesdeLineas({
    repuestos: c.repuestos,
    manoObraLineas: resolverManoObraLineas(c),
    descuentoTipo: tipoDescuentoEfectivo(c),
    descuentoAlcance: alcanceDescuentoEfectivo(c),
    descuentoValor: valorDescuentoEfectivo(c),
    totalPersistido: c.total_persistido_clp ?? c.total_clp,
  });
  const servidor = lecturaTotalServidor(c);
  const completos = lineas.totales_completos;
  const gMo = grupos.find((g) => g.id === 'mano_obra');
  const gRep = grupos.find((g) => g.id === 'repuestos');
  const manoObra = gMo ? gMo.subtotal : lineas.mano_obra_clp;
  const repuestos = gRep ? gRep.subtotal : 0;
  const subtotal = manoObra == null || repuestos == null ? null : manoObra + repuestos;
  // Una sola fuente: el descuento se recalcula desde las líneas actuales con la
  // misma regla del backend y del editor completo (totalesDesdeLineas).
  const tipoDesc = tipoDescuentoEfectivo(c);
  const descuentoClp = Math.max(0, lineas.descuento_clp || 0);
  // El total sale de las mismas líneas, así subtotal − descuento = total siempre,
  // incluso con ediciones aún no guardadas o respuestas con totales desactualizados.
  const total = completos ? lineas.total_clp : null;
  const parcial = !completos ? (servidor.parcial ?? lineas.total_conocido_parcial_clp) : null;
  const meta = (c.metadata || {}) as { recargo_domicilio_aplicado_clp?: unknown };
  const recargo = entero(meta.recargo_domicilio_aplicado_clp);
  return {
    grupos,
    manoObra,
    repuestos,
    subtotal,
    descuentoClp,
    descuentoEtiqueta: etiquetaDescuentoDesglose(c, descuentoClp),
    total,
    totalTexto: total == null ? 'Incompleto' : formatearMontoCLP(total),
    parcialTexto: parcial != null && parcial > 0 ? formatearMontoCLP(parcial) : null,
    completos,
    ivaIncluido: !c.precios_iva || c.precios_iva === 'incluido',
    neto: total == null ? null : Math.round(total / 1.19),
    iva: total == null ? null : total - Math.round(total / 1.19),
    recargoDomicilioIncluido: recargo > 0 ? recargo : null,
  };
}
