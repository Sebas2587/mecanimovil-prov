export type Fila = { titulo: string; detalle?: string; meta?: string };

export type Respuesta = {
  texto: string;
  titulo?: string;
  filas?: Fila[];
  /** Lo que el agente consultó o comprobó, según informa el servidor. */
  pasos?: string[];
  siguiente?: string;
  opciones?: Array<{ etiqueta: string; envia: string }>;
  /** Acción con efecto en espera: solo se ejecuta al tocar el botón. */
  confirmacion?: { etiqueta: string; token?: string };
  whatsapp?: { telefono: string; texto: string };
  enlace?: { etiqueta: string; ruta: string };
};

export type Turno = { id: string; pedido: string; respuesta?: Respuesta };
