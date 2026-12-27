export type Fila = { titulo: string; detalle?: string; meta?: string };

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
  /** Lo que el agente consultó o comprobó, según informa el servidor. */
  pasos?: string[];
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

export type Turno = { id: string; pedido: string; respuesta?: Respuesta };
