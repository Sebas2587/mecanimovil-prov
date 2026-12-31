import type { Calculo, Descuento, Edicion, ItemEdicion, IvaModo } from './fichaEdicionV7Service';

/** Borrador en memoria de la edición manual, compartido entre ítems y descuento. */
export type Borrador = {
  id: number;
  original: Edicion;
  mano_obra: ItemEdicion[];
  repuestos: ItemEdicion[];
  descuento: Descuento;
  iva_modo: IvaModo;
  comentario: string;
  calculo: Calculo | null;
  quitado: { tipo: 'mano_obra' | 'repuesto'; item: ItemEdicion; indice: number } | null;
};

let actual: Borrador | null = null;
const oyentes = new Set<() => void>();

export const borradorV7 = {
  obtener: () => actual,
  iniciar: (e: Edicion) => {
    if (actual && actual.id === e.id) return actual;
    actual = { id: e.id, original: e, mano_obra: e.mano_obra.map((i) => ({ ...i })), repuestos: e.repuestos.map((i) => ({ ...i })), descuento: { ...e.descuento }, iva_modo: e.iva_modo ?? 'todo', comentario: e.comentario, calculo: e.calculo, quitado: null };
    return actual;
  },
  actualizar: (cambio: Partial<Borrador>) => {
    if (!actual) return;
    actual = { ...actual, ...cambio };
    oyentes.forEach((f) => f());
  },
  descartar: () => {
    if (!actual) return;
    const e = actual.original;
    actual = { id: e.id, original: e, mano_obra: e.mano_obra.map((i) => ({ ...i })), repuestos: e.repuestos.map((i) => ({ ...i })), descuento: { ...e.descuento }, iva_modo: e.iva_modo ?? 'todo', comentario: e.comentario, calculo: e.calculo, quitado: null };
    oyentes.forEach((f) => f());
  },
  limpiar: () => { actual = null; },
  suscribir: (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; },
  sucio: () => {
    if (!actual) return false;
    const e = actual.original;
    const limpio = (l: ItemEdicion[]) => l.map((i) => [i.nombre, i.cantidad, i.precio_unitario_con_iva]);
    return JSON.stringify([limpio(actual.mano_obra), limpio(actual.repuestos), actual.descuento, actual.iva_modo, actual.comentario]) !== JSON.stringify([limpio(e.mano_obra), limpio(e.repuestos), e.descuento, e.iva_modo ?? 'todo', e.comentario]);
  },
  cuerpo: () => {
    if (!actual) return {};
    const env = (l: ItemEdicion[]) => l.map((i) => ({ id: i.id.startsWith('nuevo-') ? '' : i.id, nombre: i.nombre, cantidad: i.cantidad, precio_unitario_con_iva: i.precio_unitario_con_iva }));
    return { mano_obra: env(actual.mano_obra), repuestos: env(actual.repuestos), descuento: actual.descuento, iva_modo: actual.iva_modo, comentario: actual.comentario };
  },
  invalido: () => {
    if (!actual) return 'Sin borrador';
    const todos = [...actual.mano_obra, ...actual.repuestos];
    if (!todos.length) return 'La cotización debe tener al menos un ítem.';
    if (todos.some((i) => !i.nombre.trim() || !(i.precio_unitario_con_iva > 0) || !(i.cantidad > 0))) return 'Hay ítems sin precio. Complétalos antes de guardar.';
    if (actual.descuento.tipo !== 'ninguno' && !(Number(actual.descuento.valor) > 0)) return 'Falta el valor del descuento.';
    return null;
  },
};
