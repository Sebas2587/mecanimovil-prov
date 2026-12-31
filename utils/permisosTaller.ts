/**
 * Política única de permisos por rol dentro del taller.
 *
 * - Mandante (dueño): todo.
 * - Supervisor: solo los recursos que el dueño marcó en `permisos`.
 * - Mecánico de equipo: por defecto solo su trabajo asignado. Un recurso se abre
 *   únicamente si la sesión trae `permisos[recurso] === true`.
 *
 * El backend sigue siendo quien autoriza cada llamada; esto evita mostrar y abrir
 * lo que la sesión no tiene.
 */
import type { PermisosSupervisor } from '@/services/equipoTallerService';

export type RolTaller = 'mandante' | 'supervisor' | 'mecanico';
export type RecursoTaller = keyof PermisosSupervisor;
export type Permisos = PermisosSupervisor | null | undefined;

export function resolverRolTaller(...candidatos: unknown[]): RolTaller {
  for (const c of candidatos) {
    if (c === 'mandante' || c === 'supervisor' || c === 'mecanico') return c;
  }
  return 'mandante';
}

export function puedeEnTaller(rol: RolTaller, permisos: Permisos, recurso: RecursoTaller): boolean {
  if (rol === 'mandante') return true;
  return permisos?.[recurso] === true;
}

/** Precios, costos y cobros. El supervisor conserva lo que ya veía; el mecánico necesita «finanzas». */
export function puedeVerMontos(rol: RolTaller, permisos: Permisos): boolean {
  return rol !== 'mecanico' || puedeEnTaller(rol, permisos, 'finanzas');
}

/** Costos internos de caja: solo el dueño y supervisores con «finanzas». */
export function puedeAccederCostosCaja(rol: RolTaller, permisos: Permisos): boolean {
  return rol === 'mandante' || (rol === 'supervisor' && permisos?.finanzas === true);
}

/** El agente responde con datos de todo el taller: nunca para el mecánico de equipo. */
export function puedeUsarAgente(rol: RolTaller): boolean {
  return rol !== 'mecanico';
}

/** Pantallas propias del trabajo asignado (nombre de ruta de expo-router). */
const RUTAS_MECANICO = new Set([
  'index', '(tabs)', '(auth)', '+not-found', '_sitemap',
  'ordenes', 'perfil', 'calendario',
  'orden-detalle/[id]', 'servicio-detalle/[id]', 'oferta-detalle/[id]', 'solicitud-detalle/[id]',
  'cita-agenda-personal/[id]', 'checklist-item/[ordenId]/[itemId]', 'chat-oferta/[ofertaId]',
  'guias-reparacion', 'notificaciones', 'preferencias-notificaciones',
  'politica-privacidad', 'terminos', 'privacidad-datos',
  'cotizacion/[token]', 'informe/[token]',
]);

/** Pantallas que un mecánico abre solo si el dueño le habilitó el recurso. */
const RUTAS_POR_RECURSO: Record<string, RecursoTaller> = {
  'mis-servicios': 'servicios',
  'crear-servicio': 'servicios',
  'especialidades-marcas': 'servicios',
  'servicio-resumen/[id]': 'servicios',
  'gestion-equipo': 'mecanicos',
  'configuracion-horarios': 'horarios',
  'agendar-cita-personal': 'agenda',
  'zonas-servicio': 'zonas_cobertura',
  'crear-zona-servicio': 'zonas_cobertura',
  'editar-zona-servicio': 'zonas_cobertura',
  'caja-taller': 'finanzas',
  'rendimiento-kpis': 'finanzas',
};

/** Solo del dueño: el supervisor no las ve en su menú. */
const RUTAS_DEL_DUENO = new Set([
  'creditos', 'suscripciones', 'configuracion-mercadopago', 'configuracion-perfil',
]);

function normalizarRuta(ruta: string): string {
  return ruta.replace(/\/index$/, '');
}

export function rutaPermitida(rol: RolTaller, permisos: Permisos, ruta: string): boolean {
  if (rol === 'mandante') return true;
  const nombre = normalizarRuta(ruta);
  const raiz = nombre.split('/')[0];
  if (rol === 'supervisor') {
    if (RUTAS_DEL_DUENO.has(raiz)) return false;
    // v7: cada sección respeta los permisos que dio el dueño.
    const recursoSupervisor = RUTAS_POR_RECURSO[nombre];
    return recursoSupervisor ? puedeEnTaller(rol, permisos, recursoSupervisor) : true;
  }
  if (RUTAS_MECANICO.has(nombre)) return true;
  const recurso = RUTAS_POR_RECURSO[nombre];
  return recurso ? puedeEnTaller(rol, permisos, recurso) : false;
}
