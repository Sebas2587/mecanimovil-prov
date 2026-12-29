import {
  detalleSeguimiento,
  estadoSeguimiento,
  patenteSeguimiento,
  vehiculoSeguimiento,
} from '@/utils/seguimientoCotizacion';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

const AHORA = new Date('2026-12-29T15:00:00-03:00');

function cot(parcial: Partial<CotizacionCanal>): CotizacionCanal {
  return {
    id: 1,
    estado: 'enviada',
    vehiculo_patente: 'ABCD12',
    total_clp: 10000,
    ...parcial,
  } as CotizacionCanal;
}

describe('seguimiento minimalista de cotizaciones', () => {
  it('distingue enviada sin abrir y vista sin respuesta usando visto_en real', () => {
    expect(estadoSeguimiento(cot({}), false, AHORA).etiqueta).toBe('Enviada sin abrir');
    expect(estadoSeguimiento(cot({ visto_en: '2026-12-29T11:02:00-03:00' }), false, AHORA).etiqueta)
      .toBe('Vista sin respuesta');
  });

  it('marca por vencer solo con vencimiento real dentro de 48 horas', () => {
    const pronto = cot({ fecha_expiracion_publica: '2026-12-30T15:00:00-03:00' });
    expect(estadoSeguimiento(pronto, false, AHORA)).toMatchObject({ etiqueta: 'Por vencer', requiereAccion: true });
    const lejos = cot({ fecha_expiracion_publica: '2027-01-10T15:00:00-03:00' });
    expect(estadoSeguimiento(lejos, false, AHORA).etiqueta).toBe('Enviada sin abrir');
    const vencida = cot({ fecha_expiracion_publica: '2026-12-28T15:00:00-03:00' });
    expect(estadoSeguimiento(vencida, false, AHORA).etiqueta).toBe('Enviada sin abrir');
  });

  it('usa estados reales para borrador, aceptada, agendada y rechazada', () => {
    expect(estadoSeguimiento(cot({ estado: 'borrador' }), false, AHORA).etiqueta).toBe('Por revisar');
    expect(estadoSeguimiento(cot({ estado: 'aceptada' }), false, AHORA).etiqueta).toBe('Aceptada');
    expect(estadoSeguimiento(cot({ estado: 'rechazada' }), false, AHORA).etiqueta).toBe('Rechazada');
    expect(estadoSeguimiento(cot({ estado: 'expirada' }), false, AHORA).etiqueta).toBe('Vencida');
  });

  it('describe sin inventar aperturas', () => {
    const vista = cot({ visto_en: '2026-12-29T11:02:00-03:00' });
    const texto = detalleSeguimiento(vista, estadoSeguimiento(vista, false, AHORA), null, AHORA);
    expect(texto).toMatch(/^Vista hoy/);
    expect(texto).not.toMatch(/veces/);
    const enviada = cot({ enviada_en: '2026-12-28T10:00:00-03:00' });
    expect(detalleSeguimiento(enviada, estadoSeguimiento(enviada, false, AHORA), null, AHORA))
      .toBe('Enviada ayer · aún no la abre');
  });

  it('formatea vehículo con año y patente como placa', () => {
    expect(vehiculoSeguimiento(cot({ vehiculo_marca: 'Toyota', vehiculo_modelo: 'Yaris', vehiculo_anio: 2019 })))
      .toBe('Toyota Yaris 2019');
    expect(patenteSeguimiento('abcd12')).toBe('ABCD 12');
    expect(patenteSeguimiento('')).toBe('Sin patente');
  });
});
