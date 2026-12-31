/** Perfil y las pantallas de configuración que se abren desde él. */
const RUTAS = [
  '/perfil',
  '/ajustes',
  '/notificaciones',
  '/preferencias-notificaciones',
  '/configuracion-perfil',
  '/gestionar-taller',
  '/actualizar-ubicacion',
  '/mis-servicios',
  '/servicio-resumen',
  '/crear-servicio',
  '/especialidades-marcas',
  '/zonas-servicio',
  '/crear-zona-servicio',
  '/editar-zona-servicio',
  '/gestion-equipo',
  '/rendimiento-kpis',
  '/configuracion-horarios',
  '/creditos',
  '/configuracion-mercadopago',
  '/configuracion-canales',
  '/configuracion-agente-ia',
  '/cotizaciones-plantillas',
  '/casas-repuestos',
  '/mis-precios-repuestos',
  '/privacidad-datos',
  '/politica-privacidad',
  '/terminos',
  '/guias-reparacion',
  '/historial-cotizaciones',
];

export function ocultarFlotantesEnRuta(ruta: string | null | undefined): boolean {
  if (!ruta) return false;
  const limpia = ruta.split(/[?#]/)[0].replace(/^\/\(tabs\)/, '') || '/';
  return RUTAS.some((r) => limpia === r || limpia.startsWith(r + '/'));
}
