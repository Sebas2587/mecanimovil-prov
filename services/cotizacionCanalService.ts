import api from './api';
import { hidratarPreciosCotizacion } from '@/utils/cotizacionPreciosWeb';
import {
  hidratarDecisionesCotizacion,
  type DudaCotizador,
  type OrigenLinea,
  type RevisionSugerencias,
  type SugerenciaEstado,
} from '@/utils/decisionCotizador';
import {
  bytesPdfDesdeRespuesta,
  esPdf,
  filenameDesdeContentDisposition,
  leerHeader,
  nombreArchivoPdfSeguro,
} from '@/utils/ordenCompraPdf';

export interface ManoObraLinea {
  id?: string;
  nombre: string;
  monto_clp: number;
}

export const MAX_MANO_OBRA_LINEAS = 20;

export type LineaProgresoBusquedaWeb = {
  nombre: string;
  estado: 'ok' | 'buscando' | 'sin_precio' | string;
  fuente?: string;
  precio_clp?: number | null;
};

export interface ExplicacionCotizacion {
  resumen: string;
  mano_obra_detalle: string;
  origen_precios: {
    con_tienda: number;
    catalogo_o_historial: number;
    manual_taller: number;
    sin_precio: number;
  };
}

export interface PlanPedidoPrevio {
  servicio_interpretado: string;
  mano_obra_prevista: string[];
  repuestos_a_buscar: string[];
  sugerencias_posibles: Array<{ nombre: string; motivo: string }>;
  dudas_iniciales: string[];
  vehiculo_resumen: string;
}

export type ProgresoBusquedaWeb = {
  paso?: string;
  detalle?: string;
  fuentes?: string[];
  lineas?: LineaProgresoBusquedaWeb[];
};

function montoLineaMo(raw: Record<string, unknown> | ManoObraLinea | null | undefined): number {
  if (!raw) return 0;
  const row = raw as Record<string, unknown>;
  for (const key of ['monto_clp', 'precio_mano_obra_clp', 'precio_clp', 'precio_catalogo_clp']) {
    if (row[key] == null || row[key] === '') continue;
    const n = Math.round(Number(row[key]) || 0);
    if (Number.isFinite(n)) return Math.max(0, n);
  }
  return 0;
}

export function resolverManoObraLineas(c: Pick<CotizacionCanal, 'mano_obra_lineas' | 'mano_obra_clp' | 'servicio_nombre' | 'metadata'>): ManoObraLinea[] {
  const raw = (
    Array.isArray(c.mano_obra_lineas) && c.mano_obra_lineas.length
      ? c.mano_obra_lineas
      : c.metadata?.servicios_lineas
  ) || [];
  const out: ManoObraLinea[] = [];
  if (Array.isArray(raw)) {
    raw.forEach((lin, idx) => {
      if (!lin || typeof lin !== 'object') return;
      const row = lin as Record<string, unknown>;
      const nombre = String(row.nombre || '').trim();
      const monto = montoLineaMo(row);
      if (!nombre && monto <= 0 && !row.id) return;
      out.push({
        id: String(row.id || `mo-${idx + 1}`),
        nombre: nombre || 'Mano de obra',
        monto_clp: monto,
      });
    });
  }
  const mo = Math.max(0, Math.round(Number(c.mano_obra_clp) || 0));
  if (out.length) {
    const suma = out.reduce((acc, lin) => acc + lin.monto_clp, 0);
    if (suma > 0 || mo <= 0) return out.slice(0, MAX_MANO_OBRA_LINEAS);
    const n = Math.min(out.length, MAX_MANO_OBRA_LINEAS);
    const base = Math.floor(mo / n);
    const resto = mo - base * n;
    return out.slice(0, n).map((lin, i) => ({
      ...lin,
      monto_clp: base + (i === 0 ? resto : 0),
    }));
  }
  if (mo <= 0) return [];
  const titulo = (c.servicio_nombre || '').trim() || 'Mano de obra';
  return [{ id: 'mo-1', nombre: titulo, monto_clp: mo }];
}

export function sumaManoObraLineas(lineas: ManoObraLinea[]): number {
  return lineas.reduce((acc, lin) => acc + Math.max(0, Math.round(Number(lin.monto_clp) || 0)), 0);
}

export type CertezaPrecio = 'confirmado' | 'asumido' | 'referencial' | 'sin_precio';
export type CompatibilidadPieza = 'verificada' | 'probable' | 'no_verificada';
export type CalidadRepuesto = 'original' | 'oem' | 'alternativo';

export interface OpcionRepuesto {
  id: string;
  nombre: string;
  marca_repuesto?: string;
  especificacion?: string;
  calidad?: CalidadRepuesto | string;
  precio_clp?: number;
  precio_min_clp?: number;
  precio_max_clp?: number;
  fuente?: string;
  tienda?: string;
  dominio?: string;
  url?: string;
  es_proveedor_taller?: boolean;
  proveedor_id?: number | null;
  imagen_url?: string;
  certeza?: CertezaPrecio | string;
  compatibilidad?: CompatibilidadPieza | string;
  confianza?: number;
  posicion_relativa?: string;
}

export interface AlternativaRepuesto {
  etiqueta?: 'economica' | 'equivalente' | 'premium';
  nombre?: string;
  marca_repuesto?: string;
  especificacion?: string;
  precio_clp?: number;
  proveedor_nombre?: string;
  url_producto?: string;
}

/** Fuente que sostiene el precio de una línea (solo app taller). */
export interface FuenteRepuesto {
  fuente?: string;
  tienda?: string;
  dominio?: string;
  precio_clp?: number;
  url?: string;
  nombre?: string;
}

export type MotivoSinPrecio = 'especificacion' | 'sin_referencia';

export interface LineaPendientePrecio {
  id: string;
  nombre: string;
  certeza?: CertezaPrecio | string;
  especificacion_pendiente?: boolean;
}

export interface RepuestoCotizacion {
  requerimiento_vehiculo?: { estado?: string; litros?: number | null; litros_encontrados?: number[]; viscosidad?: string; fuentes?: { url?: string; cita?: string }[]; origen?: string } | null;
  alternativas_busqueda?: { nombre_producto?: string; precio_unitario_clp?: number; url?: string }[];
  /** Precio del envase en la tienda enlazada, sin margen (solo taller). */
  precio_tienda_clp?: number | null;
  precio_tienda_unitario_clp?: number | null;
  precio_tienda_verificado?: boolean;
  precio_verificado_en?: string;
  formato_venta_litros?: number | null;
  litros_requeridos?: number | null;
  litros_requeridos_origen?: string;
  envases?: { litros: number; precio_tienda_clp: number; url?: string }[];
  tienda_ficha?: string;
  compatibilidad_producto?: string;
  margen_aplicado_pct?: number | null;
  motivos_por_confirmar?: string[];
  id?: string;
  nombre: string;
  cantidad: number;
  precio_unitario_clp: number;
  precio_referencia_ia?: number;
  /** @deprecated usar fuente_marketplace */
  fuente_repuesto?: string;
  fuente_marketplace?: string;
  marca_repuesto?: string;
  /** Solo visible en app taller; omitido en link público al cliente. */
  tienda_ml?: string;
  /** Proveedor/canal legible (Catálogo del taller, historial, nickname ML, tienda web). */
  proveedor_nombre?: string;
  /** Link al producto/listado web (solo taller; omitido en vista pública). */
  url_producto?: string;
  /** Ficha verificada. Vacío si no hay. */
  url_referencia?: string;
  /** Nombre humano de esa tienda. Vacío si no hay. */
  tienda_referencia?: string;
  /** Precio verificado en la ficha, o null. */
  precio_verificado_clp?: number | null;
  /** Casa a la que el taller debería comprar. No es la tienda del link. */
  casa_sugerida?: string;
  /** true solo si el link y el precio son de casa_sugerida. */
  precio_verificado_en_casa?: boolean;
  /** Aviso cuando el link no es de la casa sugerida. Vacío si sí lo es. */
  nota_referencia?: string;
  /** Costo unitario para el taller. null si no se conoce. */
  costo_unitario_clp?: number | null;
  /** Costo que el taller declaró. No se infiere del precio cobrado. */
  costo_registrado_clp?: number | null;
  /** Costo congelado al descubrir el precio. No es un segundo margen. */
  costo_estimado_clp?: number | null;
  /** Precio unitario cobrado al cliente, según el serializer. */
  precio_cobrado_clp?: number;
  /** Margen de la línea que calculó el backend. La UI lo recalcula al editar. */
  margen_clp?: number | null;
  margen_pct?: number | null;
  /** ok | sin_referencia_valida | requiere_revision | asumido. Ausente en cotizaciones viejas. */
  validacion_estado?: 'ok' | 'sin_referencia_valida' | 'requiere_revision' | 'asumido' | '';
  /** Una frase. Vacía cuando el estado es ok. */
  validacion_motivo?: string;
  /** Qué revisó el cotizador en esta línea. */
  alertas?: string[];
  /** Título de la ficha de tienda (solo taller). */
  nombre_producto?: string;
  /** true si el precio no viene del catálogo/historial del taller (revisar antes de enviar). */
  precio_estimado?: boolean;
  /** true si el precio viene de búsqueda web (referencia de mercado, no del taller). */
  precio_referencia_mercado?: boolean;
  precio_iva_incluido?: boolean;
  comentario?: string;
  certeza?: CertezaPrecio | string;
  precio_min_clp?: number;
  precio_max_clp?: number;
  fuentes_n?: number;
  precio_capturado_en?: string;
  proveedor_id?: number | null;
  precio_marketplace_clp?: number;
  factor_mercado?: number;
  categoria?: string;
  especificacion?: string;
  especificacion_pendiente?: boolean;
  familia_sensible?: string;
  codigo_parte?: string;
  compatibilidad?: CompatibilidadPieza | string;
  /** Por qué la línea quedó sin monto: falta la variante o no hubo referencia. */
  motivo_sin_precio?: MotivoSinPrecio | string;
  consulta_casas?: {
    estado?: string;
    casa?: string;
    puede_consultar_otras?: boolean;
  };
  alternativas?: AlternativaRepuesto[];
  /** Tiendas/precios que sostienen la banda. Nunca viaja al link público. */
  fuentes_detalle?: FuenteRepuesto[];
  calidad?: CalidadRepuesto | string;
  calidad_pendiente?: boolean;
  /** País de la pieza si la ficha lo nombra (hecho en / importado de). */
  pais_origen?: string;
  seleccion_cliente?: boolean;
  precio_por_confirmar?: boolean;
  precio_a_consultar?: boolean;
  origen_precio?: string;
  tienda_sugerida_consulta?: string;
  mano_obra_sugerida_clp?: number;
  identidad_clave?: string;
  seleccion_cliente_en?: string;
  imagen_url?: string;
  opciones?: OpcionRepuesto[];
  /** ID de la casa de repuestos seleccionada (nueva lógica de consolidación). */
  casa_repuesto_id?: string;
  /** Nombre de la casa de repuestos seleccionada. */
  casa_repuesto_nombre?: string;
  /** Motivo explicado de por qué se eligió esta casa (precio, disponibilidad, etc.). */
  motivo_seleccion?: string;
  /** Cuántas alternativas había disponibles. */
  alternativas_descartadas?: number;
  /** Identidad y rol del cotizador PR48. Ausente en cotizaciones viejas. */
  identidad?: string;
  rol?: 'repuesto' | 'insumo' | 'mano de obra' | 'duda' | 'sistema' | string;
  ganancia_estimada?: boolean;
  costo_origen?: string;
  /** Por qué esta pieza no se cotizó en la tienda del resto. Vacío si sí. */
  motivo_tienda?: string;
  /** Pedido por el taller, o complemento sugerido por el cotizador. Ausente = pedido. */
  origen?: OrigenLinea | string;
  /** Por qué el cotizador sugiere esta línea. Vacío en las pedidas. */
  motivo_sugerencia?: string;
  /** Solo sugerencias: pendiente no se cobra; aceptada entra al total; descartada no. */
  estado_sugerencia?: SugerenciaEstado | string;
}

export type CanalCotizacion =
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'directo'
  | 'canal'
  | string;

export interface CotizacionCanal {
  id: number;
  conversation: number | null;
  es_libre?: boolean;
  cliente_nombre?: string;
  cliente_telefono?: string;
  cliente_display?: string;
  canal?: CanalCotizacion;
  /** Cita creada al aceptar (libre); en adicionales apunta a la cita principal. */
  cita_personal_id?: number | null;
  /** Visita vigente o, si ya se entregó, la última cita cerrada. */
  cita_ultima_id?: number | null;
  /** activa | cerrada | vacío si todavía no hay visita. */
  cita_ultima_estado?: 'activa' | 'cerrada' | '' | null;
  cita_origen_id?: number | null;
  /** Cita activa con día y hora confirmados. */
  tiene_horario_agendado?: boolean;
  fecha_agendada?: string;
  hora_agendada?: string;
  /** Respuesta de cierre: la orden ya estaba terminada y no pasa a Perdidos. */
  cierre?: 'terminada' | string;
  /** Se puede editar ítems (IA o manual) y reenviar; false si ya hay horario. */
  permite_edicion_completa?: boolean;
  token?: string | null;
  numero_publico?: string | null;
  url_publica?: string | null;
  share_url?: string | null;
  visto_en?: string | null;
  estado: 'borrador' | 'enviada' | 'aceptada' | 'rechazada' | 'expirada' | 'cancelada';
  tipo_documento?: 'estimacion' | 'cotizacion' | string;
  tipo_documento_emitido?: string;
  repuestos_confirmados?: number;
  repuestos_total?: number;
  puede_enviar_firme?: boolean;
  lineas_pendientes_precio?: LineaPendientePrecio[];
  total_min_clp?: number;
  total_max_clp?: number;
  modalidad: 'taller' | 'domicilio';
  /** Dirección del cliente cuando modalidad es domicilio. */
  direccion_servicio?: string;
  vehiculo_marca: string;
  vehiculo_modelo: string;
  vehiculo_anio?: number | null;
  vehiculo_patente: string;
  vehiculo_cilindraje: string;
  vehiculo_vin: string;
  tipo_motor: string;
  tipo_motor_label: string;
  aviso_motor: string;
  servicio_nombre: string;
  descripcion_problema: string;
  repuestos: RepuestoCotizacion[];
  mano_obra_lineas?: ManoObraLinea[];
  mano_obra_clp: number;
  entrega_via?: 'app' | 'sesion_meta' | 'whatsapp_template' | 'link_publico' | string | null;
  entrega_pendiente_compartir?: boolean;
  /** Guardó cambios sobre un folio ya emitido; el cliente aún ve la versión anterior. */
  emision_pendiente?: boolean;
  costo_repuestos_clp: number;
  /** Totales de margen del serializer. La UI recalcula en vivo desde las líneas. */
  costo_total_repuestos_clp?: number | null;
  cobrado_total_repuestos_clp?: number | null;
  ganancia_repuestos_clp?: number | null;
  margen_repuestos_pct?: number | null;
  /** Líneas que no quedaron en ok o que traen una alerta. Ausente si el backend no lo envía. */
  alertas_validacion?: Array<{
    repuesto?: string;
    estado?: string;
    motivo?: string;
    alertas?: string[];
  }>;
  descuento_tipo?: '' | 'monto' | 'porcentaje' | null;
  descuento_alcance?: 'mano_obra' | 'total' | null;
  descuento_valor?: number | null;
  descuento_clp?: number;
  descuento_etiqueta?: string;
  dias_validez?: number;
  fecha_expiracion_publica?: string | null;
  total_clp: number;
  total_persistido_clp?: number | null;
  total_conocido_parcial_clp?: number | null;
  total_alineado?: boolean | null;
  totales_completos?: boolean | null;
  totales_faltantes?: string[];
  totales_fuente?: string | null;
  precios_iva?: 'incluido' | string | null;
  duracion_minutos_estimada?: number | null;
  advertencias?: string[];
  notas_internas?: string;
  politicas_cotizacion?: string;
  listo_para_enviar?: boolean;
  pendientes_revision?: string[];
  message_envio?: number | null;
  enviada_en?: string | null;
  aceptada_en?: string | null;
  rechazada_en?: string | null;
  explicacion_cotizacion?: ExplicacionCotizacion | null;
  creado_en?: string;
  actualizado_en?: string;
  metadata?: {
    origen?: string;
    sesion_id?: number;
    plantilla_id?: number;
    listo_para_enviar?: boolean;
    pendientes_revision?: string[];
    vehiculo_kilometraje_actual?: number | null;
    vehiculo_fuente?: string;
    patente_enriquecida?: string;
    precio_desde_catalogo?: boolean;
    precio_parcial_catalogo?: boolean;
    valores_estimativos?: boolean;
    respaldo_sin_gemini?: boolean;
    /** pendiente | ok | sin_resultados | error — búsqueda web Gemini URL Context */
    busqueda_web_estado?: 'pendiente' | 'ok' | 'sin_resultados' | 'error' | 'cancelada' | string;
    busqueda_web_task_id?: string;
    busqueda_web_en?: string;
    busqueda_web_progreso?: ProgresoBusquedaWeb;
    busqueda_web_ids?: string[];
    reabierta_por_taller?: boolean;
    compra_repuestos_registrada?: boolean;
    cotizacion_original_id?: number;
    cita_personal_id?: number;
    entrega_canal?: 'app' | 'sesion_meta' | 'whatsapp_template' | 'link_publico' | string;
    entrega_canal_motivo?: string;
    servicios_lineas?: Array<{
      id?: string;
      nombre?: string;
      monto_clp?: number;
      precio_mano_obra_clp?: number;
      precio_clp?: number;
      precio_catalogo_clp?: number;
    }>;
  };
  /** Dudas del cotizador al taller. Pendientes bloquean el envío. */
  dudas?: DudaCotizador[];
  /** pendiente: espera opinión. resuelta: el agente puede continuar. */
  revision_sugerencias?: RevisionSugerencias;
  cotizacion_original_id?: number | null;
  es_cotizacion_adicional?: boolean;
  motivo_servicio_adicional?: string;
  servicio_principal_nombre?: string | null;
  ejecucion_adicional?: 'misma_visita' | 'nueva_fecha' | null;
  fecha_propuesta?: string | null;
  hora_propuesta?: string | null;
}

export interface CotizacionPlantilla {
  id: number;
  titulo: string;
  snapshot: Record<string, unknown>;
  vehiculo_marca?: string;
  vehiculo_modelo?: string;
  vehiculo_cilindraje?: string;
  /** true si la plantilla la generó el aprendizaje del agente al enviar. */
  aprendizaje_auto?: boolean;
  servicio_nombre?: string;
  uso_count: number;
  creado_en: string;
  actualizado_en: string;
}

export interface GenerarCotizacionIaPayload {
  conversation_id?: number | null;
  cliente_nombre?: string;
  cliente_telefono?: string;
  servicio_nombre?: string;
  descripcion_problema?: string;
  modalidad?: 'taller' | 'domicilio';
  direccion_servicio?: string;
  vehiculo?: Record<string, unknown>;
  plantilla_id?: number;
}

export interface CrearCotizacionAdicionalPayload {
  cita_id: number;
  cotizacion_original_id: number;
  motivo_servicio_adicional: string;
  modo: 'catalogo' | 'ia';
  servicios_catalogo?: Array<{ oferta_servicio_id: number; cantidad?: number }>;
  servicio_nombre?: string;
  descripcion_problema?: string;
  ejecucion_adicional?: 'misma_visita' | 'nueva_fecha';
  fecha_propuesta?: string | null;
  hora_propuesta?: string | null;
}

export interface GenerarCotizacionIaResponse {
  disponible: boolean;
  cotizacion?: CotizacionCanal;
  error?: string | null;
  latencia_ms?: number;
  desde_plantilla?: boolean;
  respaldo_sin_gemini?: boolean;
  aviso_respaldo?: string | null;
}

export function cotizacionPermiteEdicionCompleta(c: CotizacionCanal): boolean {
  // Enviada se corrige reabriéndola a borrador. Aceptada queda cerrada.
  if (c.estado !== 'borrador') return false;
  if (typeof c.permite_edicion_completa === 'boolean') return c.permite_edicion_completa;
  return true;
}

/** Primer envío: solo borrador. No reutilizar edición completa para mostrar el CTA. */
export function cotizacionPermiteEnviar(c: CotizacionCanal): boolean {
  return c.estado === 'borrador' || Boolean(c.emision_pendiente);
}

export function cotizacionEsActualizacion(c: Pick<CotizacionCanal, 'numero_publico' | 'emision_pendiente'> | null | undefined): boolean {
  return Boolean(c?.numero_publico || c?.emision_pendiente);
}

export type VistaPreviaPublica = {
  numero_publico?: string | null;
  servicio_nombre?: string;
  descripcion_problema?: string;
  notas_cotizacion?: string;
  politicas_cotizacion?: string;
  fecha_expiracion_publica?: string | null;
  cliente?: { nombre?: string; telefono?: string; direccion?: string } | null;
  cliente_nombre?: string;
  taller?: { nombre?: string; telefono?: string; direccion?: string } | null;
  vehiculo_marca?: string;
  vehiculo_modelo?: string;
  vehiculo_anio?: number | string | null;
  vehiculo_patente?: string;
  modalidad?: string;
  mano_obra_lineas?: Array<{ id?: string; nombre?: string; monto_clp?: number }>;
  mano_obra_clp?: number;
  tipo_documento?: 'estimacion' | 'cotizacion' | string;
  total_min_clp?: number;
  total_max_clp?: number;
  repuestos?: Array<{
    nombre?: string;
    cantidad?: number;
    precio_unitario_clp?: number;
    precio_min_clp?: number;
    precio_max_clp?: number;
    origen?: OrigenLinea | string;
    estado_sugerencia?: SugerenciaEstado | string;
  }>;
  costo_repuestos_clp?: number;
  descuento_clp?: number;
  descuento_etiqueta?: string;
  total_clp?: number;
  es_trabajo_adicional?: boolean;
};

export function calcularDescuentoCotizacion(opts: {
  costoRepuestos: number;
  manoObra: number;
  tipo?: CotizacionCanal['descuento_tipo'];
  alcance?: CotizacionCanal['descuento_alcance'];
  valor?: number | null;
}): { descuentoClp: number; total: number; etiqueta: string } {
  const costoRep = Math.max(0, Math.round(opts.costoRepuestos || 0));
  const mo = Math.max(0, Math.round(opts.manoObra || 0));
  const bruto = costoRep + mo;
  const tipo = (opts.tipo || '').trim();
  if (tipo !== 'monto' && tipo !== 'porcentaje') {
    return { descuentoClp: 0, total: bruto, etiqueta: '' };
  }
  const alcance = opts.alcance === 'total' ? 'total' : 'mano_obra';
  const base = alcance === 'mano_obra' ? mo : bruto;
  let desc = 0;
  if (tipo === 'porcentaje') {
    const pct = Math.min(100, Math.max(0, Number(opts.valor) || 0));
    desc = Math.round(base * pct / 100);
  } else {
    desc = Math.max(0, Math.round(Number(opts.valor) || 0));
  }
  desc = Math.min(desc, base);
  const alcanceTxt = alcance === 'total' ? 'total' : 'mano de obra';
  const etiqueta = tipo === 'porcentaje'
    ? `Descuento ${Number(opts.valor) || 0}% sobre ${alcanceTxt}`
    : `Descuento $${desc.toLocaleString('es-CL')} sobre ${alcanceTxt}`;
  return { descuentoClp: desc, total: Math.max(0, bruto - desc), etiqueta };
}

export function clampDiasValidez(value?: number | string | null): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 30;
  return Math.min(90, Math.max(1, n));
}

export function errorEnvioFirme(err: unknown): {
  message: string;
  pendientes: LineaPendientePrecio[];
} | null {
  const resp = (err as { response?: { status?: number; data?: Record<string, unknown> } })?.response;
  if (!resp?.data || typeof resp.data !== 'object') return null;
  const raw = resp.data.lineas_pendientes ?? resp.data.lineas_pendientes_precio;
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const titleRaw = resp.data.error;
  const message = typeof titleRaw === 'string'
    ? titleRaw
    : Array.isArray(titleRaw) && typeof titleRaw[0] === 'string'
      ? titleRaw[0]
      : 'Faltan precios por confirmar';
  return { message, pendientes: raw as LineaPendientePrecio[] };
}

function sanitizarRepuestoEdicion(rep: RepuestoCotizacion): RepuestoCotizacion {
  const {
    precio_estimado: _estimado,
    precio_referencia_mercado: _mercado,
    opciones: _opciones,
    ...rest
  } = rep;
  return rest;
}

export function payloadEdicionCotizacion(c: CotizacionCanal): Partial<CotizacionCanal> {
  const lineasMo = resolverManoObraLineas(c);
  const patch: Partial<CotizacionCanal> = {
    servicio_nombre: c.servicio_nombre,
    descripcion_problema: c.descripcion_problema,
    modalidad: c.modalidad,
    direccion_servicio: c.direccion_servicio,
    cliente_nombre: c.cliente_nombre,
    cliente_telefono: c.cliente_telefono,
    repuestos: (c.repuestos ?? []).map(sanitizarRepuestoEdicion),
    mano_obra_lineas: lineasMo,
    mano_obra_clp: sumaManoObraLineas(lineasMo),
    descuento_tipo: c.descuento_tipo || '',
    descuento_alcance: c.descuento_alcance || 'mano_obra',
    descuento_valor: c.descuento_valor ?? 0,
    notas_internas: c.notas_internas,
    politicas_cotizacion: c.politicas_cotizacion,
    dias_validez: clampDiasValidez(c.dias_validez),
    duracion_minutos_estimada: c.duracion_minutos_estimada,
  };
  if (c.es_cotizacion_adicional) {
    const modo = c.ejecucion_adicional || 'misma_visita';
    patch.ejecucion_adicional = modo;
    patch.fecha_propuesta = modo === 'nueva_fecha' ? (c.fecha_propuesta || null) : null;
    patch.hora_propuesta = modo === 'nueva_fecha' ? (c.hora_propuesta || null) : null;
  }
  return patch;
}

function fuenteVerificadaRepuesto(rep: RepuestoCotizacion): boolean {
  const key = (rep.fuente_marketplace || rep.fuente_repuesto || '').trim().toLowerCase();
  return (
    key === 'mercadolibre'
    || key === 'catalogo'
    || key === 'catálogo'
    || key === 'historial'
    || key === 'web'
  );
}

function certezaFirmeRepuesto(rep?: Pick<RepuestoCotizacion, 'certeza'> | null): boolean {
  const c = String(rep?.certeza || '').trim();
  return c === 'confirmado' || c === 'asumido';
}

/** El taller escribió el unitario: el subtotal es cantidad × este monto. */
export function patchPrecioEscritoPorTaller(precio: number): Partial<RepuestoCotizacion> {
  const next = Math.max(0, Math.round(Number(precio) || 0));
  if (next <= 0) {
    return {
      precio_unitario_clp: 0,
      precio_min_clp: 0,
      precio_max_clp: 0,
      certeza: 'sin_precio',
    };
  }
  return {
    precio_unitario_clp: next,
    precio_min_clp: next,
    precio_max_clp: next,
    certeza: 'asumido',
    precio_estimado: true,
  };
}

function conservarCostoLocal(
  next: RepuestoCotizacion,
  src: RepuestoCotizacion,
): RepuestoCotizacion {
  const out = { ...next };
  const claves = ['costo_unitario_clp', 'costo_estimado_clp', 'costo_registrado_clp'] as const;
  claves.forEach((clave) => {
    if (out[clave] == null && src[clave] != null) {
      out[clave] = src[clave];
    }
  });
  if (!out.origen && src.origen) out.origen = src.origen;
  if (!out.motivo_sugerencia && src.motivo_sugerencia) out.motivo_sugerencia = src.motivo_sugerencia;
  if (!out.estado_sugerencia && src.estado_sugerencia) out.estado_sugerencia = src.estado_sugerencia;
  return out;
}

function conDecisionDe(
  dest: RepuestoCotizacion,
  src?: RepuestoCotizacion | null,
): RepuestoCotizacion {
  if (!src) return dest;
  return {
    ...dest,
    origen: src.origen ?? dest.origen,
    motivo_sugerencia: src.motivo_sugerencia || dest.motivo_sugerencia,
    estado_sugerencia: src.estado_sugerencia ?? dest.estado_sugerencia,
  };
}

function aplicarPrecioLocal(
  dest: RepuestoCotizacion,
  src: RepuestoCotizacion,
): RepuestoCotizacion {
  return {
    ...dest,
    cantidad: src.cantidad ?? dest.cantidad,
    precio_unitario_clp: src.precio_unitario_clp,
    precio_min_clp: src.precio_min_clp,
    precio_max_clp: src.precio_max_clp,
    certeza: src.certeza,
    fuente_marketplace: src.fuente_marketplace,
    fuente_repuesto: src.fuente_repuesto,
    proveedor_nombre: src.proveedor_nombre,
    proveedor_id: src.proveedor_id,
    tienda_ml: src.tienda_ml,
    url_producto: src.url_producto,
    nombre_producto: src.nombre_producto,
    fuentes_detalle: src.fuentes_detalle,
    fuentes_n: src.fuentes_n,
  };
}

function montoDeFicha(rep?: RepuestoCotizacion | null): number {
  if (!rep) return 0;
  const unit = Math.round(Number(rep.precio_unitario_clp) || 0);
  if (unit > 0) return unit;
  const ficha = Math.round(Number(rep.precio_marketplace_clp) || 0);
  if (ficha > 0) return ficha;
  return Math.round(Number(rep.precio_min_clp) || 0);
}

function fusionarLineaRepuesto(
  rLoc: RepuestoCotizacion,
  rRem?: RepuestoCotizacion,
): RepuestoCotizacion {
  if (!rRem) return rLoc;
  const remoto = { ...rRem };
  if (!(remoto.precio_unitario_clp > 0)) {
    const ficha = montoDeFicha(remoto);
    if (ficha > 0) remoto.precio_unitario_clp = ficha;
  }
  const nombreLocal = (rLoc.nombre || '').trim();
  const localCero = !rLoc.precio_unitario_clp;
  const localFirme = certezaFirmeRepuesto(rLoc) && !localCero;
  const remoteMejor = !localFirme && (
    fuenteVerificadaRepuesto(remoto)
    || ((remoto.precio_unitario_clp || 0) > 0 && localCero)
  );
  if (localFirme) {
    return conservarCostoLocal({
      ...aplicarPrecioLocal(remoto, rLoc),
      nombre: nombreLocal || remoto.nombre,
    }, rLoc);
  }
  const precio = remoteMejor
    ? remoto.precio_unitario_clp
    : (rLoc.precio_unitario_clp ?? remoto.precio_unitario_clp);
  return conservarCostoLocal({
    ...remoto,
    nombre: nombreLocal || remoto.nombre,
    cantidad: rLoc.cantidad ?? rRem.cantidad,
    precio_unitario_clp: precio,
    certeza: (precio || 0) > 0 && rRem.certeza === 'sin_precio'
      ? (remoteMejor ? 'referencial' : (rLoc.certeza || 'referencial'))
      : (rRem.certeza || rLoc.certeza),
  }, rLoc);
}

/** Fusiona precios/fuentes remotos sobre las líneas que el taller todavía tiene. */
export function mergeRepuestosPreservandoEdicion(
  local: RepuestoCotizacion[],
  remoto: RepuestoCotizacion[],
): RepuestoCotizacion[] {
  if (!local.length) return local;
  if (!remoto.length) return local;
  return local.map((rLoc, idx) => {
    const rRem = rLoc.id
      ? remoto.find((r) => r.id === rLoc.id)
      : remoto[idx];
    return conDecisionDe(fusionarLineaRepuesto(rLoc, rRem), rRem);
  });
}

/** Conserva nombres y precios locales si el PATCH vuelve con un snapshot viejo. */
export function fusionarRepuestosEnviados(
  enviados: RepuestoCotizacion[] | undefined,
  guardados: RepuestoCotizacion[] | undefined,
): RepuestoCotizacion[] {
  const sent = enviados ?? [];
  const saved = guardados ?? [];
  if (!sent.length) return [];
  if (!saved.length) return sent;
  return sent.map((src, i) => {
    const r = src.id ? saved.find((x) => x.id === src.id) : saved[i];
    if (!r) return src;
    const nombreEnviado = (src.nombre || '').trim();
    const precioLocal = Number(src.precio_unitario_clp || 0);
    const precioSaved = Number(r.precio_unitario_clp || 0);
    const keepLocalPrecio = (precioLocal > 0 && precioSaved <= 0)
      || (certezaFirmeRepuesto(src) && precioLocal > 0);
    let next: RepuestoCotizacion = { ...r };
    if (nombreEnviado && nombreEnviado !== (r.nombre || '').trim()) {
      next.nombre = nombreEnviado;
    }
    if (src.cantidad != null && src.cantidad !== r.cantidad) {
      next.cantidad = src.cantidad;
    }
    if (keepLocalPrecio) {
      next = aplicarPrecioLocal(next, src);
    }
    return conDecisionDe(conservarCostoLocal(next, src), src);
  });
}

export function adicionalRequiereFecha(c: CotizacionCanal): boolean {
  return Boolean(
    c.es_cotizacion_adicional
    && c.ejecucion_adicional === 'nueva_fecha'
    && (!c.fecha_propuesta || !c.hora_propuesta)
  );
}

function hidratarCotizacion(c: CotizacionCanal): CotizacionCanal {
  return hidratarDecisionesCotizacion(hidratarPreciosCotizacion(c));
}

function hidratarLista(rows: CotizacionCanal[]): CotizacionCanal[] {
  return rows.map(hidratarCotizacion);
}

class CotizacionCanalService {
  async esperarPreciosWeb(
    id: number,
    opts?: {
      intervalMs?: number;
      maxMs?: number;
      onTick?: (cotizacion: CotizacionCanal) => void;
      shouldStop?: () => boolean;
    },
  ): Promise<CotizacionCanal> {
    const intervalMs = opts?.intervalMs ?? 1_000;
    const maxMs = opts?.maxMs ?? 45_000;
    const started = Date.now();
    let last = await this.obtener(id, { sinRetry: true });
    opts?.onTick?.(last);
    while (
      last.metadata?.busqueda_web_estado === 'pendiente'
      && !opts?.shouldStop?.()
      && Date.now() - started < maxMs
    ) {
      await new Promise((resolve) => {
        setTimeout(resolve, intervalMs);
      });
      last = await this.obtener(id, { sinRetry: true });
      opts?.onTick?.(last);
    }
    return last;
  }

  async interpretarPedido(payload: {
    servicio_nombre: string;
    descripcion_problema?: string;
    vehiculo?: {
      marca?: string;
      modelo?: string;
      patente?: string;
      anio?: number;
      cilindraje?: string;
    };
  }): Promise<PlanPedidoPrevio> {
    const response = await api.post('/ordenes/cotizaciones-canal/interpretar-pedido/', payload, {
      timeout: 15000,
    });
    return response.data as PlanPedidoPrevio;
  }

  async transcribirAudio(
    audioBlob: Blob,
    mimeType = 'audio/webm',
  ): Promise<{ disponible: boolean; texto: string; error?: string }> {
    const form = new FormData();
    const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
    form.append('audio', audioBlob, `dictado.${ext}`);
    form.append('mime_type', mimeType);
    const response = await api.post('/ordenes/cotizaciones-canal/transcribir-audio/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 35000,
    });
    return response.data as { disponible: boolean; texto: string; error?: string };
  }

  async generarIa(payload: GenerarCotizacionIaPayload): Promise<GenerarCotizacionIaResponse> {
    const response = await api.post('/ordenes/cotizaciones-canal/generar-ia/', payload, {
      timeout: 90000,
    });
    return response.data as GenerarCotizacionIaResponse;
  }

  async crearBorrador(payload: GenerarCotizacionIaPayload): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post('/ordenes/cotizaciones-canal/crear-borrador/', payload);
    return response.data as { cotizacion: CotizacionCanal };
  }

  async crearAdicional(payload: CrearCotizacionAdicionalPayload): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post('/ordenes/cotizaciones-canal/crear-adicional/', payload);
    return response.data as { cotizacion: CotizacionCanal };
  }

  async cotizarItems(
    id: number,
    payload: { nombres?: string[]; repuestos?: RepuestoCotizacion[]; repuesto_ids?: string[] },
  ): Promise<{ cotizacion: CotizacionCanal; agregados: string[]; busqueda_web: boolean }> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/cotizar-items/`, payload, {
      timeout: 45000,
    });
    const data = response.data as {
      cotizacion: CotizacionCanal;
      agregados: string[];
      busqueda_web: boolean;
    };
    return {
      ...data,
      cotizacion: hidratarCotizacion(data.cotizacion),
    };
  }

  async consultarCasas(
    id: number,
    payload: { repuesto_id: string; proveedor_id?: number; solo_restantes?: boolean },
  ): Promise<{ cotizacion: CotizacionCanal; resultado: { ok?: boolean; motivo?: string; enviadas?: number; casas?: string[] } }> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/consultar-casas/`, payload);
    const data = response.data as {
      cotizacion: CotizacionCanal;
      resultado: { ok?: boolean; motivo?: string; enviadas?: number; casas?: string[] };
    };
    return {
      ...data,
      cotizacion: hidratarCotizacion(data.cotizacion),
    };
  }

  async actualizar(
    id: number,
    patch: Partial<CotizacionCanal> & { conversation_id?: number | null },
  ): Promise<CotizacionCanal> {
    const response = await api.patch(`/ordenes/cotizaciones-canal/${id}/`, patch);
    return hidratarCotizacion(response.data as CotizacionCanal);
  }

  async vistaPrevia(id: number): Promise<VistaPreviaPublica> {
    const response = await api.get(`/ordenes/cotizaciones-canal/${id}/vista-previa/`);
    return response.data as VistaPreviaPublica;
  }

  async reabrir(id: number): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/reabrir/`);
    return response.data as CotizacionCanal;
  }

  async confirmarPrecioRepuesto(
    id: number,
    payload: {
      repuesto_id: string;
      precio_clp: number;
      proveedor_id?: number | null;
      proveedor_nombre?: string;
      especificacion?: string;
      guardar_en_mis_precios?: boolean;
    },
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/confirmar-precio-repuesto/`,
      payload,
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async asumirPrecioRepuesto(
    id: number,
    repuestoIds?: string[],
    modo: 'techo' | 'ficha' = 'techo',
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/asumir-precio-repuesto/`,
      { repuesto_id: repuestoIds || [], modo },
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async definirEspecificacion(
    id: number,
    payload: { repuesto_id: string; especificacion: string },
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/definir-especificacion/`,
      payload,
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async definirLitrosRequeridos(
    id: number,
    payload: { repuesto_id: string; litros: number },
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      '/ordenes/cotizaciones-canal/' + id + '/definir-litros-requeridos/',
      payload,
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async opcionesRepuesto(
    id: number,
    repuestoId: string,
  ): Promise<{ opciones: OpcionRepuesto[]; calidad_cliente?: string }> {
    const response = await api.get(`/ordenes/cotizaciones-canal/${id}/opciones-repuesto/`, {
      params: { repuesto_id: repuestoId },
    });
    return response.data as { opciones: OpcionRepuesto[]; calidad_cliente?: string };
  }

  async usarOpcionRepuesto(
    id: number,
    payload: { repuesto_id: string; opcion_id: string; guardar_en_mis_precios?: boolean },
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/usar-opcion-repuesto/`,
      payload,
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async definirCalidad(
    id: number,
    payload: { repuesto_id: string; calidad: CalidadRepuesto },
  ): Promise<{ cotizacion: CotizacionCanal }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/definir-calidad/`,
      payload,
    );
    return response.data as { cotizacion: CotizacionCanal };
  }

  async enviarVitrina(
    id: number,
    payload?: { repuesto_ids?: string[] },
  ): Promise<{ ok?: boolean; url?: string }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/enviar-vitrina/`,
      payload || {},
    );
    return response.data as { ok?: boolean; url?: string };
  }

  async registrarCompraRepuestos(
    id: number,
    items: Array<{
      repuesto_id: string;
      precio_clp: number;
      proveedor_id?: number | null;
      proveedor_nombre?: string;
    }>,
  ): Promise<{ ok: boolean; creados: number }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/registrar-compra-repuestos/`,
      { items },
    );
    return response.data as { ok: boolean; creados: number };
  }

  async enviar(id: number, tipoDocumento?: 'estimacion' | 'cotizacion'): Promise<{
    cotizacion: CotizacionCanal;
    message_id: number | null;
    share_url?: string | null;
    entrega_via?: 'app' | 'sesion_meta' | 'whatsapp_template' | 'link_publico' | string;
    entrega_mensaje?: string | null;
  }> {
    const response = await api.post(
      `/ordenes/cotizaciones-canal/${id}/enviar/`,
      tipoDocumento ? { tipo_documento: tipoDocumento } : {},
    );
    return response.data as {
      cotizacion: CotizacionCanal;
      message_id: number | null;
      share_url?: string | null;
      entrega_via?: 'app' | 'sesion_meta' | 'whatsapp_template' | 'link_publico' | string;
      entrega_mensaje?: string | null;
    };
  }

  async cancelar(id: number): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/cancelar/`);
    return hidratarCotizacion(response.data as CotizacionCanal);
  }

  async eliminar(id: number): Promise<{ eliminada: boolean; id: number; estado: string; modo: string }> {
    const response = await api.delete(`/ordenes/cotizaciones-canal/${id}/`);
    return response.data as { eliminada: boolean; id: number; estado: string; modo: string };
  }

  async decidirSugerencia(
    id: number,
    lineaId: string,
    accion: 'aceptar' | 'descartar',
  ): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/sugerencias/`, {
      linea_id: lineaId,
      accion,
    });
    const data = response.data as CotizacionCanal | { cotizacion?: CotizacionCanal };
    const body = 'cotizacion' in data && data.cotizacion ? data.cotizacion : data as CotizacionCanal;
    return hidratarCotizacion(body);
  }

  async confirmarDuda(id: number, dudaId: string): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/dudas/confirmar/`, {
      id: dudaId,
    });
    const data = response.data as CotizacionCanal | { cotizacion?: CotizacionCanal };
    const body = 'cotizacion' in data && data.cotizacion ? data.cotizacion : data as CotizacionCanal;
    return hidratarCotizacion(body);
  }

  async cancelarBusqueda(id: number): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/cancelar-busqueda/`);
    return hidratarCotizacion(response.data as CotizacionCanal);
  }

  async marcarAceptada(id: number): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/marcar-aceptada/`);
    return response.data as CotizacionCanal;
  }

  async marcarPerdida(id: number): Promise<CotizacionCanal> {
    const response = await api.post(`/ordenes/cotizaciones-canal/${id}/marcar-perdida/`);
    return response.data as CotizacionCanal;
  }

  async listar(params?: { page?: number; page_size?: number; q?: string }): Promise<CotizacionCanal[]> {
    const search = new URLSearchParams();
    if (params?.page != null) search.set('page', String(params.page));
    if (params?.page_size != null) search.set('page_size', String(params.page_size));
    const consulta = params?.q?.trim();
    if (consulta) search.set('q', consulta);
    const qs = search.toString();
    const url = qs ? `/ordenes/cotizaciones-canal/?${qs}` : '/ordenes/cotizaciones-canal/';
    const response = await api.get(url);
    const data = response.data as CotizacionCanal[] | { results?: CotizacionCanal[] };
    const rows = Array.isArray(data) ? data : data?.results ?? [];
    return hidratarLista(rows);
  }

  async listarPorConversacion(conversationId: number): Promise<CotizacionCanal[]> {
    const response = await api.get(`/ordenes/cotizaciones-canal/por-conversacion/${conversationId}/`);
    const data = response.data as CotizacionCanal[] | { results?: CotizacionCanal[] };
    const rows = Array.isArray(data) ? data : data?.results ?? [];
    return hidratarLista(rows);
  }

  async obtener(
    id: number,
    opts?: { sinRetry?: boolean },
  ): Promise<CotizacionCanal> {
    const qs = opts?.sinRetry ? '?sin_retry=1' : '';
    const response = await api.get(`/ordenes/cotizaciones-canal/${id}/${qs}`);
    return hidratarCotizacion(response.data as CotizacionCanal);
  }

  async listarPlantillas(filtro?: {
    marca?: string;
    modelo?: string;
    cilindraje?: string;
  }): Promise<CotizacionPlantilla[]> {
    const params = new URLSearchParams();
    if (filtro?.marca?.trim()) params.set('marca', filtro.marca.trim());
    if (filtro?.modelo?.trim()) params.set('modelo', filtro.modelo.trim());
    if (filtro?.cilindraje?.trim()) params.set('cilindraje', filtro.cilindraje.trim());
    const qs = params.toString();
    const url = qs
      ? `/ordenes/cotizaciones-canal-plantillas/?${qs}`
      : '/ordenes/cotizaciones-canal-plantillas/';
    const response = await api.get(url);
    const data = response.data as CotizacionPlantilla[] | { results?: CotizacionPlantilla[] };
    if (Array.isArray(data)) return data;
    return data?.results ?? [];
  }

  async guardarPlantilla(payload: {
    titulo: string;
    cotizacion_id?: number;
    snapshot?: Record<string, unknown>;
  }): Promise<CotizacionPlantilla> {
    const response = await api.post('/ordenes/cotizaciones-canal-plantillas/', payload);
    return response.data as CotizacionPlantilla;
  }

  async eliminarPlantilla(id: number): Promise<void> {
    await api.delete(`/ordenes/cotizaciones-canal-plantillas/${id}/`);
  }

  /** PDF de orden de compra para la casa de repuestos. Misma sesión que el resto de la API. */
  async descargarOrdenCompraPdf(id: number): Promise<{ bytes: Uint8Array; filename: string }> {
    const response = await api.get(`/ordenes/cotizaciones-canal/${id}/orden-compra-pdf/`, {
      responseType: 'arraybuffer',
      timeout: 60000,
    });
    const bytes = bytesPdfDesdeRespuesta(response.data);
    if (!esPdf(bytes)) {
      throw new Error('respuesta-pdf-invalida');
    }
    const header = leerHeader(response.headers, 'content-disposition');
    const filename = nombreArchivoPdfSeguro(
      filenameDesdeContentDisposition(header, `orden-compra-${id}.pdf`),
      id,
    );
    return { bytes, filename };
  }
}

const cotizacionCanalService = new CotizacionCanalService();
export default cotizacionCanalService;
