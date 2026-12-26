import { puedeEnTaller, puedeUsarAgente, puedeVerMontos, resolverRolTaller, rutaPermitida } from '@/utils/permisosTaller';

const SOLO_DUENO = ['caja-taller', 'rendimiento-kpis', 'gestion-equipo', 'configuracion-perfil', 'configuracion-mercadopago', 'creditos', 'suscripciones', 'configuracion-agente-ia', 'agente-taller', 'crear-servicio', 'mis-servicios'];

describe('permisos por rol del taller', () => {
  it('el dueño entra a todo', () => {
    for (const ruta of SOLO_DUENO) expect(rutaPermitida('mandante', null, ruta)).toBe(true);
    expect(puedeEnTaller('mandante', null, 'finanzas')).toBe(true);
    expect(puedeVerMontos('mandante', null)).toBe(true);
  });

  it('el mecánico sin permisos solo llega a su trabajo', () => {
    for (const ruta of SOLO_DUENO) expect(rutaPermitida('mecanico', null, ruta)).toBe(false);
    for (const ruta of ['index', '(tabs)', 'ordenes', 'perfil', 'calendario', 'orden-detalle/[id]', 'guias-reparacion']) {
      expect(rutaPermitida('mecanico', null, ruta)).toBe(true);
    }
    expect(puedeVerMontos('mecanico', {})).toBe(false);
    expect(puedeUsarAgente('mecanico')).toBe(false);
  });

  it('una ruta desconocida queda cerrada para el mecánico', () => {
    expect(rutaPermitida('mecanico', null, 'pantalla-nueva')).toBe(false);
  });

  it('el mecánico recibe exactamente lo que se le configuró', () => {
    const permisos = { servicios: true, finanzas: false };
    expect(rutaPermitida('mecanico', permisos, 'mis-servicios')).toBe(true);
    expect(rutaPermitida('mecanico', permisos, 'crear-servicio')).toBe(true);
    expect(rutaPermitida('mecanico', permisos, 'caja-taller')).toBe(false);
    expect(rutaPermitida('mecanico', permisos, 'gestion-equipo')).toBe(false);
    expect(puedeVerMontos('mecanico', { finanzas: true })).toBe(true);
  });

  it('solo cuenta un true explícito', () => {
    expect(puedeEnTaller('mecanico', { servicios: 'true' } as never, 'servicios')).toBe(false);
    expect(puedeEnTaller('supervisor', {}, 'servicios')).toBe(false);
  });

  it('el gerente/supervisor nunca toca cobros ni cuenta del dueño', () => {
    for (const ruta of ['suscripciones', 'configuracion-mercadopago', 'configuracion-perfil']) {
      expect(rutaPermitida('supervisor', { finanzas: true, servicios: true }, ruta)).toBe(false);
    }
    expect(puedeUsarAgente('supervisor')).toBe(true);
  });

  it('toma el primer rol válido que informe el servidor', () => {
    expect(resolverRolTaller(undefined, 'mecanico')).toBe('mecanico');
    expect(resolverRolTaller('supervisor', 'mecanico')).toBe('supervisor');
  });
});
