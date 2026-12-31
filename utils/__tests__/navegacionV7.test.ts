import {
  esPantallaPrincipalV7,
  etiquetaPestanaV7,
  inicioPorRol,
  muestraNuevaCotizacionV7,
  pestanaVisibleV7,
  rolNavegacion,
} from '@/utils/navegacionV7';
import { rutaPermitida } from '@/utils/permisosTaller';
import { ocultarFlotantesEnRuta } from '@/components/navigation/rutasSinFlotantes';
import {
  agruparPorDia,
  categoriaAviso,
  destinoAviso,
} from '@/services/notificacionesV7Service';

describe('navegación inferior v7 por rol', () => {
  it('administrador y supervisor ven Cotizaciones, Taller y Cuenta', () => {
    for (const rol of ['mandante', 'supervisor'] as const) {
      expect(rolNavegacion(rol)).toBe('administrador');
      expect(['cotizaciones', 'index', 'perfil'].every((p) => pestanaVisibleV7(rol, p as never))).toBe(true);
      expect(pestanaVisibleV7(rol, 'bandeja')).toBe(false);
      expect(pestanaVisibleV7(rol, 'calendario')).toBe(false);
      expect(etiquetaPestanaV7(rol, 'index', 'Hoy')).toBe('Taller');
      expect(etiquetaPestanaV7(rol, 'perfil', 'Menú')).toBe('Cuenta');
    }
  });

  it('el mecánico ve solo Mis trabajos y Cuenta', () => {
    expect(pestanaVisibleV7('mecanico', 'index')).toBe(true);
    expect(pestanaVisibleV7('mecanico', 'perfil')).toBe(true);
    expect(pestanaVisibleV7('mecanico', 'cotizaciones')).toBe(false);
    expect(pestanaVisibleV7('mecanico', 'ordenes')).toBe(false);
    expect(etiquetaPestanaV7('mecanico', 'index', 'Hoy')).toBe('Mis trabajos');
  });

  it('inicio por rol', () => {
    expect(inicioPorRol('mandante')).toBe('/cotizaciones');
    expect(inicioPorRol('mecanico')).toBe('/');
  });

  it('la barra inferior solo va en pantallas principales y Nueva cotización solo en Cotizaciones', () => {
    expect(esPantallaPrincipalV7('/cotizaciones')).toBe(true);
    expect(esPantallaPrincipalV7('/')).toBe(true);
    expect(esPantallaPrincipalV7('/perfil')).toBe(true);
    expect(esPantallaPrincipalV7('/ajustes')).toBe(false);
    expect(esPantallaPrincipalV7('/notificaciones')).toBe(false);
    expect(muestraNuevaCotizacionV7('/cotizaciones')).toBe(true);
    expect(muestraNuevaCotizacionV7('/')).toBe(false);
    expect(muestraNuevaCotizacionV7('/perfil')).toBe(false);
  });
});

describe('permisos de rutas v7', () => {
  it('el mecánico no abre Ajustes, pero sí sus notificaciones y preferencias', () => {
    expect(rutaPermitida('mecanico', null, 'ajustes')).toBe(false);
    expect(rutaPermitida('mecanico', null, 'notificaciones')).toBe(true);
    expect(rutaPermitida('mecanico', null, 'preferencias-notificaciones')).toBe(true);
    expect(rutaPermitida('mecanico', null, 'cotizaciones')).toBe(false);
  });

  it('mandante y supervisor abren Ajustes', () => {
    expect(rutaPermitida('mandante', null, 'ajustes')).toBe(true);
    expect(rutaPermitida('supervisor', null, 'ajustes')).toBe(true);
  });

  it('sin botones flotantes en ajustes y notificaciones', () => {
    expect(ocultarFlotantesEnRuta('/ajustes')).toBe(true);
    expect(ocultarFlotantesEnRuta('/notificaciones')).toBe(true);
    expect(ocultarFlotantesEnRuta('/preferencias-notificaciones')).toBe(true);
    expect(ocultarFlotantesEnRuta('/perfil')).toBe(true);
  });
});

describe('centro de notificaciones v7', () => {
  const base = { id: 1, tipo: 'system', titulo: '', mensaje: '', leida: false, fecha_leida: null, fecha_creacion: '' };

  it('clasifica avisos por tipo', () => {
    expect(categoriaAviso({ ...base, data: { type: 'agente_ia_cotizacion_aceptada' } })).toBe('aprobacion');
    expect(categoriaAviso({ ...base, data: { type: 'agente_ia_cotizacion_rechazada' } })).toBe('rechazo');
    expect(categoriaAviso({ ...base, data: { type: 'pipeline_cotizacion_adicional_borrador' } })).toBe('extra');
    expect(categoriaAviso({ ...base, data: { type: 'orden_asignada_mecanico' } })).toBe('asignado');
  });

  it('abre el detalle correspondiente y limita al mecánico a sus órdenes', () => {
    expect(destinoAviso({ ...base, data: { type: 'agente_ia_cotizacion_aceptada', cotizacion_id: 7 } }, false))
      .toBe('/cotizacion-canal/7');
    expect(destinoAviso({ ...base, data: { type: 'orden_asignada_mecanico', orden_id: '3', cotizacion_id: 9 } }, true))
      .toBe('/orden-detalle/3');
    expect(destinoAviso({ ...base, data: { type: 'x', cotizacion_id: 9 } }, true)).toBeNull();
  });

  it('agrupa en Hoy y Antes', () => {
    const ahora = new Date(2026, 11, 31, 17, 10);
    const hoy = new Date(2026, 11, 31, 9, 0).toISOString();
    const ayer = new Date(2026, 11, 30, 9, 0).toISOString();
    const g = agruparPorDia([{ fecha_creacion: hoy }, { fecha_creacion: ayer }], ahora);
    expect(g.hoy).toHaveLength(1);
    expect(g.antes).toHaveLength(1);
  });
});

describe('inicio por rol tras el ingreso (respuesta de Diseño)', () => {
  const { resolveProveedorRoute } = require('@/utils/auth/resolveProveedorRoute');
  const base = { tiene_perfil: true, onboarding_completado: true, estado_verificacion: 'aprobado' };
  it('administrador y supervisor entran a Cotizaciones', () => {
    expect(resolveProveedorRoute({ ...base, rol_taller: 'mandante' })).toEqual({ kind: 'href', href: '/cotizaciones' });
    expect(resolveProveedorRoute({ ...base, rol_taller: 'supervisor' })).toEqual({ kind: 'href', href: '/cotizaciones' });
    expect(resolveProveedorRoute({ ...base })).toEqual({ kind: 'href', href: '/cotizaciones' });
  });
  it('el mecánico entra a Mis trabajos', () => {
    expect(resolveProveedorRoute({ ...base, rol_taller: 'mecanico' })).toEqual({ kind: 'href', href: '/(tabs)' });
  });
});

describe('permisos del supervisor en Ajustes', () => {
  it('abre Ajustes, pero no las pantallas solo del dueño', () => {
    expect(rutaPermitida('supervisor', null, 'ajustes')).toBe(true);
    expect(rutaPermitida('supervisor', null, 'configuracion-perfil')).toBe(false);
    expect(rutaPermitida('supervisor', null, 'configuracion-canales')).toBe(true);
  });
});

describe('supervisor: secciones según permisos', () => {
  it('sin el permiso no abre la sección; con el permiso sí', () => {
    const sinNada = { servicios: false, mecanicos: false, horarios: false };
    expect(rutaPermitida('supervisor', sinNada, 'mis-servicios')).toBe(false);
    expect(rutaPermitida('supervisor', sinNada, 'gestion-equipo')).toBe(false);
    expect(rutaPermitida('supervisor', sinNada, 'configuracion-horarios')).toBe(false);
    const todo = { servicios: true, mecanicos: true, horarios: true };
    expect(rutaPermitida('supervisor', todo, 'mis-servicios')).toBe(true);
    expect(rutaPermitida('supervisor', todo, 'gestion-equipo')).toBe(true);
    expect(rutaPermitida('supervisor', todo, 'configuracion-horarios')).toBe(true);
  });
  it('el dueño siempre puede y lo del dueño sigue bloqueado para el supervisor', () => {
    expect(rutaPermitida('mandante', null, 'mis-servicios')).toBe(true);
    expect(rutaPermitida('supervisor', { finanzas: true }, 'configuracion-mercadopago')).toBe(false);
  });
});
