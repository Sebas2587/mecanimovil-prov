import {
  dividirPedidoCotizador,
  dudasPendientesCotizacion,
  resumenPildoraVehiculo,
  subtotalRepuestoLinea,
  sugerenciasPendientesCotizacion,
  textoEtapaGeneracion,
  textoRespaldoPrecios,
} from '@/utils/cotizadorMinimal';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

describe('cotizadorMinimal utils', () => {
  it('divide un pedido corto en servicioNombre sin duplicar descripcion', () => {
    expect(dividirPedidoCotizador('Cambio de aceite y filtros')).toEqual({
      servicioNombre: 'Cambio de aceite y filtros',
      descripcion: '',
    });
  });

  it('divide un pedido multilínea o largo conservando el detalle en descripcion', () => {
    const res = dividirPedidoCotizador('Cambio de aceite\nTambién revisar ruido en frenos delanteros');
    expect(res.servicioNombre).toBe('Cambio de aceite');
    expect(res.descripcion).toContain('revisar ruido en frenos delanteros');
  });

  it('genera una sola línea de etapa sin porcentajes ni plan', () => {
    expect(textoEtapaGeneracion('generando')).toBe('Interpretando el servicio…');
    expect(
      textoEtapaGeneracion('precios', {
        lineas: [{ nombre: 'Pastillas delanteras', estado: 'buscando' }],
      }),
    ).toBe('Buscando precio de Pastillas delanteras…');
    expect(textoEtapaGeneracion('listo')).toBe('Verificando la cotización…');
  });

  it('nunca inventa precio cuando falta precio_unitario_clp', () => {
    expect(
      subtotalRepuestoLinea({ nombre: 'Filtro', cantidad: 1, precio_unitario_clp: 0 }),
    ).toBeNull();
    expect(
      subtotalRepuestoLinea({ nombre: 'Aceite 5W-30', cantidad: 4, precio_unitario_clp: 8500 }),
    ).toBe(34000);
  });

  it('filtra dudas y sugerencias pendientes y genera texto de respaldo', () => {
    const cot = {
      id: 10,
      conversation: null,
      dudas: [
        { id: 'd1', texto: '¿Pastillas delanteras o traseras?', confirmada: false },
        { id: 'd2', texto: 'Ya confirmada', confirmada: true },
      ],
      repuestos: [
        { id: 'r1', nombre: 'Aceite', cantidad: 1, precio_unitario_clp: 34000, origen: 'pedido' },
        {
          id: 'r2',
          nombre: 'Filtro de aire',
          cantidad: 1,
          precio_unitario_clp: 12000,
          origen: 'sugerencia',
          estado_sugerencia: 'pendiente',
        },
      ],
    } as unknown as CotizacionCanal;

    expect(dudasPendientesCotizacion(cot)).toHaveLength(1);
    expect(sugerenciasPendientesCotizacion(cot)).toHaveLength(1);
    expect(textoRespaldoPrecios(cot, 0)).toBe('Precios del taller y repuestos verificados');
    expect(textoRespaldoPrecios(cot, 1)).toBe('1 línea espera la aprobación del taller para enviar');
  });

  it('formatea la píldora de vehículo con patente y ficha', () => {
    const p = resumenPildoraVehiculo({
      color: '', vin: '', motor: '', tipoMotor: '', desdePatente: true,
      patente: 'JKRT42',
      marca: 'Toyota',
      modelo: 'Yaris',
      anio: '2019',
      cilindraje: '1.5 L',
    });
    expect(p).toEqual({ placa: 'JKRT 42', detalle: 'Toyota Yaris 2019 · 1.5 L' });
  });
});
