export type Fila = { titulo: string; detalle?: string; meta?: string };

export type ComprobanteCambio = { campo: string; antes: string; despues: string };

export type ComprobanteAccion = {
  tipo: 'comprobante';
  id?: number;
  tipo_accion: string;
  entidad: string;
  entidad_id: string;
  titulo: string;
  resumen: string;
  verificado_en_bd: boolean;
  evidencia?: string;
  cambios?: ComprobanteCambio[];
  creado_en?: string;
};

export type BloqueServiciosAgrupados = {
  tipo: 'servicios_agrupados';
  titulo: string;
  total: number;
  activos: number;
  pausados: number;
  categorias: Array<{
    nombre: string;
    cantidad: number;
    items: Array<{
      id?: number | string;
      nombre: string;
      estado: string;
      activo: boolean;
      precio_clp: string;
      mano_obra_clp?: string;
      repuestos_clp?: string;
      marcas_modelos?: string;
    }>;
  }>;
};

export type BloqueCotizaciones = {
  tipo: 'cotizaciones';
  titulo: string;
  total: number;
  items: Array<{
    id?: number | string;
    folio: string;
    cliente: string;
    telefono?: string;
    vehiculo?: string;
    patente?: string;
    servicio: string;
    total_clp: string;
    estado: string;
    fecha?: string;
    url_publica?: string;
  }>;
};

export type BloqueClientes = {
  tipo: 'clientes';
  titulo: string;
  total: number;
  items: Array<{
    id?: number | string;
    nombre: string;
    telefono?: string;
    correo?: string;
    patentes?: string[];
    canal?: string;
    fuentes?: string[];
  }>;
};

export type BloqueAgenda = {
  tipo: 'agenda';
  titulo: string;
  total: number;
  items: Array<{
    id: string;
    titulo: string;
    detalle?: string;
    meta?: string;
  }>;
};

export type BloqueResumenKpis = {
  tipo: 'resumen_kpis';
  titulo: string;
  kpis: Array<{
    etiqueta: string;
    valor: string;
    tono?: 'positivo' | 'neutro' | 'marca';
  }>;
};


export type BloqueVehiculoResuelto = {
  tipo: 'vehiculo_resuelto';
  titulo: string;
  patente: string;
  marca: string;
  modelo: string;
  anio?: string;
  cilindraje?: string;
  tipo_motor?: string;
  vin?: string;
  fuente?: string;
  historial?: string[];
};

export type RepuestoCotizacionItem = {
  nombre: string;
  cantidad: number;
  precio_unitario_clp: number;
  precio_fmt: string;
  subtotal_clp?: number;
  subtotal_fmt?: string;
  tienda?: string;
  url?: string;
  fuente?: string;
};

export type BloqueCotizacionSoloTaller = {
  costo_repuestos_clp: number;
  costo_repuestos_fmt: string;
  mano_obra_clp: number;
  mano_obra_fmt: string;
  margen_estimado_clp: number;
  margen_estimado_fmt: string;
};

export type BloqueCotizacionDesglose = {
  tipo: 'cotizacion_desglose';
  cotizacion_id?: number;
  folio?: string;
  estado?: string;
  verificado_en_bd?: boolean;
  expandido_por_defecto?: boolean;
  titulo: string;
  cliente?: string;
  telefono?: string;
  vehiculo?: string;
  patente?: string;
  servicio: string;
  observaciones?: string;
  mano_obra_clp: number;
  mano_obra_fmt: string;
  fuente_mano_obra?: string;
  repuestos: RepuestoCotizacionItem[];
  costo_repuestos_clp: number;
  costo_repuestos_fmt: string;
  subtotal_neto_clp: number;
  subtotal_neto_fmt: string;
  iva_clp: number;
  iva_fmt: string;
  total_clp: number;
  total_fmt: string;
  solo_taller?: BloqueCotizacionSoloTaller;
  advertencias?: string[];
  link_publico?: string;
  pdf_url?: string;
};

export type PreguntaAclaratoriaOpcion = {
  etiqueta: string;
  envia: string;
};

export type PreguntaAclaratoria = {
  id: string;
  campo?: string;
  pregunta: string;
  opciones?: PreguntaAclaratoriaOpcion[];
};

export type BloquePreguntasAclaratorias = {
  tipo: 'preguntas_aclaratorias';
  titulo: string;
  contexto?: string;
  preguntas: PreguntaAclaratoria[];
};

export type EstadoTareaAgente =
  | 'en_curso'
  | 'esperando_respuesta'
  | 'completada'
  | 'parcial'
  | 'fallida'
  | 'cancelada';

export type PasoPlanAgente = {
  id: string;
  titulo: string;
  agente?: string;
  agente_nombre?: string;
  estado: 'pendiente' | 'en_curso' | 'hecho' | 'error';
  detalle?: string;
};

export type PasoProgresoVivo = {
  id?: string;
  texto: string;
  detalle?: string;
  agente?: string;
  herramienta?: string;
  iteracion?: number;
  estado: 'hecho' | 'ahora' | 'error';
};

export type TareaAgenteResumen = {
  id?: number;
  run_id: string;
  hilo_id?: number | null;
  estado: EstadoTareaAgente;
  estado_etiqueta: string;
  intencion?: string;
  titulo: string;
  pedido_original?: string;
  plan?: PasoPlanAgente[];
  pasos?: PasoProgresoVivo[];
  agente_activo?: string;
  herramienta_activa?: string;
  fase_actual?: string;
  detalle_actual?: string;
  porcentaje?: number;
  iteracion_actual?: number;
  max_iteraciones?: number;
  reintentos?: number;
  verificado_en_bd?: boolean;
  evidencia_verificacion?: string;
  motivo_cierre?: string;
  resultado_resumen?: string;
  preguntas_pendientes?: PreguntaAclaratoria[];
  en_segundo_plano?: boolean;
  creado_en?: string | null;
  actualizado_en?: string | null;
  finalizado_en?: string | null;
};

export type TareaAgenteDetalle = TareaAgenteResumen & {
  respuesta?: Record<string, unknown> | null;
};

export type ProgresoAgenteVivo = {
  tarea_id?: number | null;
  run_id: string;
  hilo_id?: number | null;
  estado: 'pendiente' | 'en_curso' | 'completado' | 'completada' | 'parcial' | 'fallida' | 'esperando_respuesta' | 'cancelada' | 'no_encontrado';
  estado_tarea?: EstadoTareaAgente;
  estado_etiqueta?: string;
  titulo?: string;
  fase_actual: string;
  detalle_actual?: string;
  agente_activo?: string;
  herramienta_activa?: string;
  plan?: PasoPlanAgente[];
  pasos: PasoProgresoVivo[];
  porcentaje: number;
  iteracion_actual?: number;
  max_iteraciones?: number;
  reintentos?: number;
  verificado_en_bd?: boolean;
  evidencia_verificacion?: string;
  motivo_cierre?: string;
  resultado_resumen?: string;
  actualizado_en?: string;
};

export type BloqueOrquestacion = {
  tipo: 'orquestacion';
  titulo: string;
  intencion: string;
  fases_completadas: string[];
  agentes: Array<{
    id: string;
    nombre: string;
    estado: string;
    resumen: string;
  }>;
  evaluador: {
    aprobado: boolean;
    ciclos: number;
    observaciones: string[];
  };
  aprendizaje?: {
    guardado: boolean;
    id?: number;
    nombre: string;
    veces_usado?: number;
  } | null;
};

export type AprendizajeAgenteItem = {
  id: number;
  nombre: string;
  intencion_clave: string;
  descripcion?: string;
  agentes_usados: string[];
  herramientas_usadas: string[];
  pasos_resumen?: string[];
  veces_usado: number;
  exitoso: boolean;
  creado_en?: string;
  actualizado_en: string;
};

export type BloqueUi =
  | BloqueServiciosAgrupados
  | BloqueCotizaciones
  | BloqueClientes
  | BloqueAgenda
  | BloqueResumenKpis
  | BloqueVehiculoResuelto
  | BloqueCotizacionDesglose
  | BloquePreguntasAclaratorias
  | BloqueOrquestacion
  | ComprobanteAccion;

export type HiloResumenItem = {
  id: number;
  titulo: string;
  creado_en?: string;
  actualizado_en: string;
  cantidad_mensajes?: number;
  cantidad_acciones?: number;
  ultimo_extracto?: string;
};

export type AccionLogItem = {
  id: number;
  hilo_id?: number | null;
  hilo_titulo?: string;
  tipo_accion: string;
  entidad: string;
  entidad_id: string;
  titulo: string;
  resumen: string;
  antes?: Record<string, unknown>;
  despues?: Record<string, unknown>;
  verificado_en_bd: boolean;
  evidencia_verificacion?: string;
  creado_en: string;
};

export type PermisoPropuesta = {
  tipo: 'servicio' | 'mensaje' | 'caso';
  titulo: string;
  accionEtiqueta: string;
  resumen: string;
  canal?: string;
  envioAutomatico?: boolean;
  incluyeDocumento?: boolean;
  detalles: Fila[];
  token?: string;
};

export type Respuesta = {
  texto: string;
  titulo?: string;
  filas?: Fila[];
  /** Bloques estructurados de UI (cards) generados desde datos reales en BD. */
  bloquesUi?: BloqueUi[];
  /** Comprobante verificado en BD tras ejecutar una mutación. */
  comprobante?: ComprobanteAccion;
  /** Traza compacta de orquestación multi-agente (6 fases y especialistas). */
  orquestacion?: BloqueOrquestacion;
  /** Lo que el agente consultó o comprobó, según informa el servidor. */
  pasos?: string[];
  pasosRazonamiento?: PasoProgresoVivo[];
  /** Estado explícito y persistido de la tarea ejecutada por el agente. */
  tarea?: TareaAgenteResumen;
  cotizacion?: BloqueCotizacionDesglose;
  preguntasAclaratorias?: PreguntaAclaratoria[];
  siguiente?: string;
  opciones?: Array<{ etiqueta: string; envia: string }>;
  /** Tarjeta estructurada de permiso antes de ejecutar acciones con efecto. */
  permiso?: PermisoPropuesta;
  /** Acción con efecto en espera (compatibilidad): solo se ejecuta al tocar el botón. */
  confirmacion?: { etiqueta: string; token?: string };
  whatsapp?: { telefono: string; texto: string; autoAbrir?: boolean };
  linkPublico?: string;
  pdfUrl?: string;
  documentoUrl?: string;
  enlace?: { etiqueta: string; ruta: string };
};

export type Turno = { id: string; pedido: string; progresoVivo?: ProgresoAgenteVivo; respuesta?: Respuesta };
