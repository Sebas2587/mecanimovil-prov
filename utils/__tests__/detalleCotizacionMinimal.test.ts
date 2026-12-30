import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  encabezadoEstadoDetalle,
  eventosSeguimientoDetalle,
  pasosLineaEstado,
  resumenTarjetaDetalle,
} from '@/utils/detalleCotizacionMinimal';

function base(parcial: Partial<CotizacionCanal> = {}): CotizacionCanal {
  return {
    id: 1042,
    conversation: null,
    estado: 'enviada',
    modalidad: 'taller',
    vehiculo_marca: 'Toyota',
    vehiculo_modelo: 'Yaris',
    vehiculo_anio: 2019,
    vehiculo_cilindraje: '1.5',
    vehiculo_patente: 'JKRT42',
    vehiculo_vin: '',
    tipo_motor: '',
    tipo_motor_label: '',
    aviso_motor: '',
    servicio_nombre: 'Pastillas de freno delanteras',
    descripcion_problema: '',
    cliente_nombre: 'Camila Rojas',
    mano_obra_clp: 35000,
    mano_obra_lineas: [{ id: 'mo-1', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 }],
    repuestos: [
      { id: 'r1', nombre: 'Juego de pastillas', cantidad: 1, precio_unitario_clp: 38900 },
      { id: 'r2', nombre: 'Líquido de frenos', cantidad: 1, precio_unitario_clp: 8500 },
    ],
    costo_repuestos_clp: 47400,
    total_clp: 82400,
    totales_completos: true,
    creado_en: '2026-12-29T13:15:00Z',
    enviada_en: '2026-12-29T13:24:00Z',
    ...parcial,
  } as CotizacionCanal;
}

describe('detalleCotizacionMinimal', () => {
  const ahora = new Date('2026-12-29T18:00:00Z');

  it('arma la línea de estados para todos los estados reales', () => {
    expect(pasosLineaEstado(base({ estado: 'borrador' })).map((p) => p.estado)).toEqual([
      'actual', 'pendiente', 'pendiente', 'pendiente',
    ]);
    expect(pasosLineaEstado(base({ estado: 'enviada' })).map((p) => p.estado)).toEqual([
      'hecho', 'actual', 'pendiente', 'pendiente',
    ]);
    expect(pasosLineaEstado(base({ estado: 'aceptada' })).map((p) => p.estado)).toEqual([
      'hecho', 'hecho', 'actual', 'pendiente',
    ]);
    expect(
      pasosLineaEstado(base({ estado: 'aceptada', tiene_horario_agendado: true })).map((p) => p.estado),
    ).toEqual(['hecho', 'hecho', 'hecho', 'actual']);
    expect(
      pasosLineaEstado(
        base({ estado: 'aceptada', cita_ultima_estado: 'cerrada', tiene_horario_agendado: false, cita_personal_id: null }),
      ).map((p) => p.estado),
    ).toEqual(['hecho', 'hecho', 'hecho', 'hecho']);

    const rechazada = pasosLineaEstado(base({ estado: 'rechazada' }));
    expect(rechazada[2]).toMatchObject({ etiqueta: 'Rechazada', estado: 'rechazada' });
    expect(pasosLineaEstado(base({ estado: 'expirada' }))[2].etiqueta).toBe('Vencida');
    expect(pasosLineaEstado(base({ estado: 'cancelada' }))[2].etiqueta).toBe('Cancelada');
  });

  it('distingue Enviada vs Vista y muestra solo eventos con datos reales', () => {
    const sinAbrir = base({ visto_en: null });
    expect(encabezadoEstadoDetalle(sinAbrir, ahora).titulo).toBe('Enviada');
    const evSinAbrir = eventosSeguimientoDetalle(sinAbrir, ahora);
    expect(evSinAbrir.map((e) => e.id)).toEqual(['creada', 'enviada', 'vista']);
    expect(evSinAbrir[2]).toMatchObject({ hecho: false, detalle: 'Aún sin abrir' });

    const vista = base({ visto_en: '2026-12-29T13:41:00Z' });
    expect(encabezadoEstadoDetalle(vista, ahora).titulo).toBe('Vista');
    const evVista = eventosSeguimientoDetalle(vista, ahora);
    expect(evVista[2].hecho).toBe(true);
    expect(evVista.some((e) => /apertura/i.test(e.detalle))).toBe(false);
  });

  it('calcula el resumen de tarjeta y no inventa $0 si falta un precio', () => {
    const ok = resumenTarjetaDetalle(base());
    expect(ok).toMatchObject({
      manoObraMonto: 35000,
      repuestosCantidad: 2,
      repuestosMonto: 47400,
      totalTexto: '$82.400',
      totalesCompletos: true,
      sumaParcialTexto: null,
    });

    const incompleta = resumenTarjetaDetalle(
      base({
        total_clp: null as never,
        totales_completos: false,
        total_conocido_parcial_clp: 35000,
        repuestos: [{ id: 'r1', nombre: 'Sensor', cantidad: 1, precio_unitario_clp: null } as never],
      }),
    );
    expect(incompleta.totalesCompletos).toBe(false);
    expect(incompleta.totalTexto).toBe('Incompleto');
    expect(incompleta.repuestosMonto).toBeNull();
    expect(incompleta.sumaParcialTexto).toBe('$35.000');
  });
});
