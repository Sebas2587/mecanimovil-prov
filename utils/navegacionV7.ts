/**
 * Navegación inferior por rol (diseño v7, aprobado el 31 dic 2026).
 *
 * - Administrador (mandante y supervisor): Cotizaciones · Taller · Cuenta.
 * - Mecánico del equipo: Mis trabajos · Cuenta.
 *
 * Las pestañas anteriores (Clientes, Agenda, Servicios) siguen existiendo como
 * rutas; solo dejan de ocupar un lugar en la barra y se abren desde Taller o Cuenta.
 */
import type { RolTaller } from '@/utils/permisosTaller';

export type PestanaV7 = 'cotizaciones' | 'index' | 'perfil' | 'bandeja' | 'calendario' | 'ordenes' | 'chats' | 'checklist-demo';

export type RolNavegacion = 'administrador' | 'mecanico';

export function rolNavegacion(rol: RolTaller): RolNavegacion {
  return rol === 'mecanico' ? 'mecanico' : 'administrador';
}

const VISIBLES: Record<RolNavegacion, PestanaV7[]> = {
  administrador: ['cotizaciones', 'index', 'perfil'],
  mecanico: ['index', 'perfil'],
};

export function pestanaVisibleV7(rol: RolTaller, pestana: PestanaV7): boolean {
  return VISIBLES[rolNavegacion(rol)].includes(pestana);
}

export function etiquetaPestanaV7(rol: RolTaller, pestana: PestanaV7, anterior: string): string {
  if (pestana === 'perfil') return 'Cuenta';
  if (pestana === 'cotizaciones') return 'Cotizaciones';
  if (pestana === 'index') return rolNavegacion(rol) === 'mecanico' ? 'Mis trabajos' : 'Taller';
  return anterior;
}

/** Pantalla de inicio tras el ingreso. */
export function inicioPorRol(rol: RolTaller): '/cotizaciones' | '/' {
  return rolNavegacion(rol) === 'mecanico' ? '/' : '/cotizaciones';
}

function limpiar(ruta: string | null | undefined): string {
  if (!ruta) return '/';
  const limpia = ruta.split(/[?#]/)[0].replace(/^\/\(tabs\)/, '') || '/';
  return limpia.length > 1 ? limpia.replace(/\/$/, '') : limpia;
}

/** Pantallas principales donde se ve la barra inferior. */
export function esPantallaPrincipalV7(ruta: string | null | undefined): boolean {
  const r = limpiar(ruta);
  return r === '/' || r === '/index' || r === '/cotizaciones' || r === '/perfil';
}

/** «Nueva cotización» solo en Cotizaciones. */
export function muestraNuevaCotizacionV7(ruta: string | null | undefined): boolean {
  return limpiar(ruta) === '/cotizaciones';
}
