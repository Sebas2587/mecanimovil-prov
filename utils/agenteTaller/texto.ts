/** Lectura del pedido escrito o dictado en español de Chile. */

export function plano(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const clp = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;

const MONTO = /\$?\s?(\d{1,3}(?:\.\d{3})+|\d+(?:,\d+)?)(?:\s?(millones|millon|mil|lucas|k)\b)?/;

/** «35.000», «$35000», «35 mil», «35k». Devuelve null si no hay número. */
export function leerMonto(texto: string): number | null {
  const m = plano(texto).match(MONTO);
  if (!m) return null;
  const base = Number(m[1].replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(base)) return null;
  const unidad = m[2] ?? '';
  const factor = unidad.startsWith('millon') ? 1_000_000 : unidad ? 1_000 : 1;
  return Math.round(base * factor);
}

export const esSi = (t: string) =>
  /^(si|sip|dale|ok|okey|confirmo|confirmar|correcto|claro|ya|hazlo|crealo|crear|guardar|guardalo|si, crear|si crear|si, guardar)\b/.test(plano(t));
export const esNo = (t: string) => /^(no|nop|sin buscar|no gracias|mejor no)\b/.test(plano(t));
export const esCancelar = (t: string) =>
  /^(cancela|cancelar|olvidalo|salir|dejalo|no crear|descartar)\b/.test(plano(t));

const RELLENO = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'para', 'un', 'una', 'en', 'al', 'con']);
export const palabras = (t: string) =>
  plano(t).split(/[^a-z0-9]+/).filter((p) => p.length > 1 && !RELLENO.has(p));

const raiz = (p: string) => p.replace(/(es|s)$/, '');

/** Cuánto del pedido aparece en el nombre (0 a 1). */
export function parecido(pedido: string, nombre: string): number {
  if (plano(pedido) === plano(nombre)) return 2;
  const q = palabras(pedido).map(raiz);
  if (q.length === 0) return 0;
  const n = palabras(nombre).map(raiz);
  return q.filter((p) => n.some((x) => x === p || (p.length > 3 && x.startsWith(p)))).length / q.length;
}

/** True si `nombre` aparece como palabra completa dentro de `texto`. */
export function menciona(texto: string, nombre: string): boolean {
  const n = plano(nombre);
  if (!n) return false;
  const escapado = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escapado}($|[^a-z0-9])`).test(plano(texto));
}

export type Intencion = 'listar' | 'crear' | 'modificar' | 'libre';

const AJENO = /\b(cotiza\w*|cita\w*|agenda\w*|cliente\w*|lead\w*|mecanico\w*|recordatorio|orden\w*|pendiente\w*|asignad\w*|mensaje\w*)\b/;

/** Lo que el agente resuelve con los datos del taller; el resto va al asistente del servidor. */
export function intencion(texto: string): Intencion {
  const t = plano(texto);
  const verboCrear = /\b(crea|crear|creame|creemos|agrega|agregar|agregame|anade|anadir|registra|registrar|suma|sumar|dar de alta|da de alta|nuevo servicio|configurar un servicio)\b/.test(t);
  if (verboCrear && (/\bservicio\b/.test(t) || !AJENO.test(t))) return 'crear';
  const verboCambiar = /\b(modifica\w*|edita\w*|cambia\w*|actualiza\w*|sube|subir|baja|bajar)\b/.test(t);
  if (verboCambiar && /\b(servicio\w*|precio\w*|mano de obra|valor\w*)\b/.test(t) && !AJENO.test(t)) return 'modificar';
  if (AJENO.test(t)) return 'libre';
  if (/\bservicios?\b/.test(t) && /(que|cuales|lista|muestra|muestrame|ver|mis|tengo|configurad\w*|ofrezco|catalogo)/.test(t)) return 'listar';
  if (/(cuanto (cobro|cuesta|vale)|a cuanto (tengo|esta)|que precios? tengo)/.test(t)) return 'listar';
  return 'libre';
}
