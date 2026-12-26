import type { CrearServicioData, ServicioOferta } from '@/services/serviciosApi';

export type Opcion = { id: number; nombre: string };

export type Referencia = {
  nombre: string;
  /** null cuando la búsqueda no encontró un precio. */
  precio: number | null;
  tienda: string;
  url: string;
  /** De dónde salió el precio, según el servidor. */
  origen: 'tienda' | 'taller' | 'estimado' | 'sin_resultado';
};

export type RepuestoBorrador = {
  nombre: string;
  cantidad: number;
  id?: number;
  precio?: number;
  referencia?: Referencia;
};

export type Paso =
  | 'servicio' | 'elegir_servicio' | 'vehiculo' | 'modelo' | 'tipo' | 'repuestos'
  | 'buscar' | 'vehiculo_ref' | 'precios' | 'mano_obra' | 'confirmar' | 'elegir_oferta' | 'que_cambiar';

export type Flujo = {
  paso: Paso;
  /** Presente cuando se modifica un servicio ya configurado. */
  ofertaId?: number;
  servicio?: { id: number; nombre: string; requiereRepuestos?: boolean };
  candidatos?: Opcion[];
  ofertasCandidatas?: number[];
  /** undefined: falta preguntar. null: multimarca. */
  marca?: Opcion | null;
  modelo?: Opcion | null;
  conRepuestos?: boolean;
  repuestos: RepuestoBorrador[];
  repuestosDescripcion?: string;
  manoObra?: number;
  vehiculoRef?: { marca: string; modelo: string; anio?: number };
  busqueda?: 'hecha' | 'omitida';
};

export type Fila = { titulo: string; detalle?: string; meta?: string; url?: string; urlEtiqueta?: string };

export type Respuesta = {
  texto: string;
  titulo?: string;
  filas?: Fila[];
  /** Lo que el agente consultó o comprobó para esta respuesta. */
  pasos?: string[];
  avisos?: string[];
  opciones?: Array<{ etiqueta: string; envia: string }>;
  enlace?: { etiqueta: string; ruta: string };
};

export type EstadoAgente = {
  flujo: Flujo | null;
  hiloId: number | null;
  historial: Array<{ rol: 'dueno' | 'agente'; texto: string }>;
};

export type Puertos = {
  misServicios(): Promise<ServicioOferta[]>;
  marcas(): Promise<Opcion[]>;
  modelos(marcaId: number): Promise<Opcion[]>;
  catalogo(): Promise<Array<Opcion & { requiereRepuestos?: boolean }>>;
  repuestosDeServicio(servicioId: number): Promise<Opcion[]>;
  buscarPrecios(pedido: {
    servicio: string;
    vehiculo: { marca: string; modelo: string; anio?: number };
    repuestos: string[];
  }): Promise<Referencia[]>;
  crear(datos: CrearServicioData): Promise<void>;
  actualizar(ofertaId: number, datos: Partial<CrearServicioData>): Promise<void>;
  consultarLibre(pedido: {
    texto: string;
    hiloId: number | null;
    historial: EstadoAgente['historial'];
  }): Promise<Respuesta & { hiloId?: number | null }>;
};
