import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ConfirmarPreciosSheet } from '@/components/cotizacion/ConfirmarPreciosSheet';
import { CotizacionBorradorAcciones } from '@/components/cotizacion/CotizacionBorradorAcciones';
import {
  lineaPendientePrecio,
  pendientesPrecioCotizacion,
} from '@/components/cotizacion/repuestoCerteza';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Icon = (props: Record<string, unknown>) => React.createElement(View, props);
  return new Proxy({}, { get: () => Icon });
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@/utils/haptics', () => ({
  haptics: {
    seleccion: jest.fn(),
    ligero: jest.fn(),
    medio: jest.fn(),
    exito: jest.fn(),
  },
}));

function makeCotizacion(overrides: Partial<CotizacionCanal> = {}): CotizacionCanal {
  return {
    id: 27,
    numero_publico: 'MEC-000027',
    estado: 'borrador',
    servicio_nombre: 'Cambio kit de embrague',
    vehiculo_marca: 'Mazda',
    vehiculo_modelo: 'CX-5',
    vehiculo_anio: 2019,
    mano_obra_clp: 80000,
    repuestos: [],
    ...overrides,
  } as CotizacionCanal;
}

describe('Desbloqueo de ConfirmarPreciosSheet y pendientesPrecioCotizacion', () => {
  it('excluye sugerencias pendientes/descartadas y líneas sin clasificar de pendientes', () => {
    const cot = makeCotizacion({
      repuestos: [
        {
          id: 'rep-ok',
          nombre: 'Kit de embrague',
          cantidad: 1,
          precio_unitario_clp: 186838,
          certeza: 'confirmado',
          origen: 'pedido',
        },
        {
          id: 'sug-pend',
          nombre: 'Retén trasero de cigüeñal',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          origen: 'sugerencia',
          estado_sugerencia: 'pendiente',
        },
        {
          id: 'sc-1',
          nombre: 'Pieza sin clasificar',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          identidad: 'sin_clasificar',
          origen: 'pedido',
        },
      ],
    });

    expect(pendientesPrecioCotizacion(cot)).toHaveLength(0);
    expect(lineaPendientePrecio(cot.repuestos![1])).toBe(false);
    expect(lineaPendientePrecio(cot.repuestos![2])).toBe(false);
  });

  it('caso captura #MEC-000027: ítems sin precio de tienda permiten monto manual y nunca muestran rangos ni WhatsApp', async () => {
    const onAsumir = jest.fn();
    const onConfirmarManual = jest.fn();
    const cot = makeCotizacion({
      repuestos: [
        {
          id: 'rep-sin-tienda-1',
          nombre: 'Pastillas de freno delanteras',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          origen: 'pedido',
        },
        {
          id: 'rep-sin-tienda-2',
          nombre: 'Líquido de frenos DOT 4',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          origen: 'pedido',
        },
      ],
    });

    const { queryByText, getByTestId, getByText } = await render(
      <ConfirmarPreciosSheet
        visible
        onClose={jest.fn()}
        cotizacion={cot}
        onAsumir={onAsumir}
        onConfirmarManual={onConfirmarManual}
        onEspecificacion={jest.fn()}
        onAbrirDetalle={jest.fn()}
      />,
    );

    // Prohibidos por regla del dueño
    expect(queryByText(/Enviar estimación/i)).toBeNull();
    expect(queryByText(/Pedir todo por WhatsApp/i)).toBeNull();

    // No hay botones muertos de tienda/margen cuando ningún ítem tiene precio de tienda
    expect(queryByText(/Usar el de la tienda en todas/i)).toBeNull();
    expect(queryByText(/Usar el de margen en todas/i)).toBeNull();
    expect(getByText(/Ningún repuesto pendiente tiene precio de tienda/i)).toBeTruthy();

    // Fijar precio manual en línea
    const input1 = getByTestId('input-precio-manual-rep-sin-tienda-1');
    await fireEvent.changeText(input1, '38990');
    await fireEvent.press(getByTestId('btn-fijar-manual-rep-sin-tienda-1'));

    expect(onConfirmarManual).toHaveBeenCalledWith('rep-sin-tienda-1', 38990);
  });

  it('cuando hay mezcla de ítems con tienda y sin tienda, aplicar a todos solo incluye los que tienen precio', async () => {
    const onAsumir = jest.fn();
    const cot = makeCotizacion({
      repuestos: [
        {
          id: 'rep-con-tienda',
          nombre: 'Filtro de aceite',
          cantidad: 1,
          precio_marketplace_clp: 8500,
          precio_max_clp: 11900,
          precio_unitario_clp: 11900,
          certeza: 'referencial',
          origen: 'pedido',
        },
        {
          id: 'rep-sin-tienda',
          nombre: 'Empaquetadura especial',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          origen: 'pedido',
        },
      ],
    });

    const { getByText } = await render(
      <ConfirmarPreciosSheet
        visible
        onClose={jest.fn()}
        cotizacion={cot}
        onAsumir={onAsumir}
        onConfirmarManual={jest.fn()}
        onEspecificacion={jest.fn()}
        onAbrirDetalle={jest.fn()}
      />,
    );

    await fireEvent.press(getByText('Usar tienda en 1 de 2'));
    expect(onAsumir).toHaveBeenCalledWith(['rep-con-tienda'], 'ficha');
  });

  it('cuando todos los cobrables están fijados, permite avanzar directo a Enviar cotización', async () => {
    const onListo = jest.fn();
    const onEnviar = jest.fn();
    const cot = makeCotizacion({
      repuestos: [
        {
          id: 'rep-1',
          nombre: 'Pastillas delanteras',
          cantidad: 1,
          precio_unitario_clp: 38990,
          certeza: 'confirmado',
          origen: 'pedido',
        },
      ],
    });

    const { getByText } = await render(
      <ConfirmarPreciosSheet
        visible
        onClose={jest.fn()}
        cotizacion={cot}
        onAsumir={jest.fn()}
        onConfirmarManual={jest.fn()}
        onEspecificacion={jest.fn()}
        onAbrirDetalle={jest.fn()}
        onListoParaEnviar={onListo}
      />,
    );

    await fireEvent.press(getByText('Listo para enviar'));
    expect(onListo).toHaveBeenCalledTimes(1);

    const footer = await render(
      <CotizacionBorradorAcciones
        pendientesPrecio={0}
        puedeEnviarFirme
        onConfirmarPrecios={jest.fn()}
        onEnviarFirme={onEnviar}
      />,
    );
    await fireEvent.press(footer.getByText('Enviar cotización'));
    expect(onEnviar).toHaveBeenCalledTimes(1);
  });
});
