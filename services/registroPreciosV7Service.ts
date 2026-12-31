import api from '@/services/api';

export type RepuestoLista = { nombre: string; cantidad: number; unidad?: string; precio_con_iva: number };
export type ServicioLista = {
  id: number;
  servicio: string;
  categoria: string;
  duracion_minutos: number | null;
  mano_obra_con_iva: number;
  repuestos: RepuestoLista[];
  repuestos_con_iva: number;
  total_con_iva: number;
  neto: number;
  iva: number;
  activo: boolean;
};
export type ServicioPrearmado = {
  clave: string;
  nombre: string;
  categoria: string;
  minutos: number;
  mano_obra_con_iva: number;
  repuestos: RepuestoLista[];
};
export type EstadoRegistro = {
  nombre: string;
  telefono: string;
  email: string;
  direccion: null | { calle: string; numero: string; comuna: string; ciudad: string; region: string };
  horarios: { dia_semana: number; activo: boolean; hora_inicio: string; hora_fin: string }[];
  servicios_prearmados: ServicioPrearmado[];
  servicios_activos: number;
  completado: boolean;
};

export const registroV7 = {
  solicitarCodigo: (email: string) => api.post('/usuarios/registro-taller-v7/solicitar-codigo/', { email }).then((r) => r.data),
  verificarCodigo: (email: string, codigo: string) => api.post('/usuarios/registro-taller-v7/verificar-codigo/', { email, codigo }).then((r) => r.data),
  obtener: () => api.get('/usuarios/registro-taller-v7/').then((r) => r.data),
  guardar: (datos: Record<string, unknown>) => api.patch('/usuarios/registro-taller-v7/', datos).then((r) => r.data),
  completar: (servicios: string[]) => api.post('/usuarios/registro-taller-v7/completar/', { servicios }).then((r) => r.data),
};

export const listaPreciosV7 = {
  listar: (q?: string) => api.get('/servicios/lista-precios-v7/', { params: q ? { q } : undefined }).then((r) => r.data.servicios as ServicioLista[]),
  obtener: (id: number) => api.get(`/servicios/lista-precios-v7/${id}/`).then((r) => r.data),
  crear: (datos: Record<string, unknown>) => api.post('/servicios/lista-precios-v7/', datos).then((r) => r.data),
  actualizar: (id: number, datos: Record<string, unknown>) => api.patch(`/servicios/lista-precios-v7/${id}/`, datos).then((r) => r.data),
};

export function formatoCLP(monto: number): string {
  return '$' + Math.round(monto).toLocaleString('es-CL');
}

export function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

/** Vista previa local solo para mostrar; el backend es la fuente del cálculo guardado. */
export function vistaPreviaTotal(mano: number, repuestos: { cantidad: number; precio_con_iva: number }[]) {
  const rep = repuestos.reduce((acc, r) => acc + r.precio_con_iva * (r.cantidad || 1), 0);
  const total = mano + rep;
  const neto = Math.round(total / 1.19);
  return { repuestos: rep, total, neto, iva: total - neto };
}

export function mensajeErrorApi(e: unknown, porDefecto: string): string {
  const err = e as { response?: { data?: { detail?: string; email?: string[] } }; message?: string };
  return err?.response?.data?.detail || err?.response?.data?.email?.[0] || porDefecto;
}
