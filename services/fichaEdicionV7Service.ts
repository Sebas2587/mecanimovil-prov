import api from './api';

export type ItemEdicion = {
  id: string;
  tipo: 'mano_obra' | 'repuesto';
  nombre: string;
  cantidad: number;
  unidad?: string;
  precio_unitario_con_iva: number;
  subtotal_con_iva: number;
};
export type IvaModo = 'todo' | 'solo_mano_obra';
export type Descuento = { tipo: 'ninguno' | 'monto' | 'porcentaje'; valor: string; base: 'mano_obra' | 'total' };
export type Calculo = {
  mano_obra_con_iva: number;
  repuestos_con_iva: number;
  subtotal_con_iva: number;
  descuento_con_iva: number;
  total_con_iva: number;
  neto: number;
  iva: number;
  repuestos_exentos?: number;
  iva_modo?: IvaModo;
};
export type Edicion = {
  id: number;
  numero: string;
  estado: string;
  editable: boolean;
  vehiculo: { patente: string; marca: string; modelo: string; anio: number | null };
  mano_obra: ItemEdicion[];
  repuestos: ItemEdicion[];
  descuento: Descuento;
  iva_modo?: IvaModo;
  comentario: string;
  calculo: Calculo;
  total_guardado: number;
  fecha?: string | null;
  titulo?: string;
};
export type Ficha = {
  patente: string;
  marca: string;
  modelo: string;
  anio: number | null;
  cilindrada: string;
  motor: string;
  combustible: string;
  vin: string;
  kilometraje: number | null;
  kilometraje_editable?: boolean;
  cliente: { nombre: string; telefono: string } | null;
  historial: { tipo: string; id: number; numero: string; fecha: string | null; titulo: string; estado: string; total_con_iva: number; editable: boolean }[];
};

export type ItemEnvio = { id?: string; nombre: string; cantidad: number; precio_unitario_con_iva: number };
export type CuerpoEdicion = { mano_obra?: ItemEnvio[]; repuestos?: ItemEnvio[]; descuento?: Descuento; iva_modo?: IvaModo; comentario?: string };

export const fichaV7 = {
  obtener: (patente: string) => api.get('/ordenes/ficha-vehiculo-v7/', { params: { patente } }).then((r) => r.data as Ficha),
  kilometraje: (patente: string, kilometraje: number) => api.patch('/ordenes/ficha-vehiculo-v7/kilometraje/', { patente, kilometraje }).then((r) => r.data as { kilometraje: number }),
  detalle: (id: number) => api.get(`/ordenes/ficha-vehiculo-v7/cotizacion/${id}/`).then((r) => r.data as Edicion),
};

export const edicionV7 = {
  obtener: (id: number) => api.get(`/ordenes/cotizaciones-canal/${id}/edicion-v7/`).then((r) => r.data as Edicion),
  calcular: (id: number, cuerpo: CuerpoEdicion) => api.post(`/ordenes/cotizaciones-canal/${id}/edicion-v7/calcular/`, cuerpo).then((r) => r.data as Calculo),
  guardar: (id: number, cuerpo: CuerpoEdicion) => api.patch(`/ordenes/cotizaciones-canal/${id}/edicion-v7/`, cuerpo).then((r) => r.data as Edicion),
};

export const patenteVisible = (p: string) => {
  const s = (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 6 ? s.slice(0, 4) + ' ' + s.slice(4) : s;
};

export const fechaCorta = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const ESTADO_TEXTO: Record<string, string> = {
  borrador: 'Borrador',
  enviada: 'Enviada',
  aceptada: 'Aprobada',
  rechazada: 'Rechazada',
  expirada: 'Expirada',
  cancelada: 'Cancelada',
};
