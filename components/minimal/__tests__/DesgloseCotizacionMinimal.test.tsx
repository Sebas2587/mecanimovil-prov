import React from 'react';
import { render as renderAsync, fireEvent, screen } from '@testing-library/react-native';
const render = async (ui: React.ReactElement) => {
  await renderAsync(ui);
  return await renderAsync(ui);
};
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { DesgloseCotizacionMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import { desglosePrecioCotizacion } from '@/utils/desgloseCotizacionMinimal';

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { out: () => undefined, cubic: undefined },
    useReducedMotion: () => true,
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (v: unknown) => v,
    runOnJS: (fn: unknown) => fn,
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));

let mockVerMontos = true;
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => mockVerMontos }));

function cot(parcial: Partial<CotizacionCanal> = {}): CotizacionCanal {
  return {
    id: 1,
    conversation: 1,
    estado: 'enviada',
    modalidad: 'taller',
    servicio_nombre: 'Pastillas de freno',
    mano_obra_clp: 40000,
    mano_obra_lineas: [{ id: 'mo-1', nombre: 'Cambio de pastillas', monto_clp: 40000 }],
    repuestos: [
      { id: 'r1', nombre: 'Pastillas', cantidad: 1, precio_unitario_clp: 30000 },
      { id: 'r2', nombre: 'Líquido', cantidad: 2, precio_unitario_clp: 5000 },
    ],
    costo_repuestos_clp: 40000,
    total_clp: 80000,
    totales_completos: true,
    ...parcial,
  } as CotizacionCanal;
}

beforeEach(() => {
  mockVerMontos = true;
});

describe('desglosePrecioCotizacion', () => {
  it('sin descuento no genera etiqueta', async () => {
    const d = desglosePrecioCotizacion(cot());
    expect(d.subtotal).toBe(80000);
    expect(d.descuentoClp).toBe(0);
    expect(d.descuentoEtiqueta).toBeNull();
    expect(d.total).toBe(80000);
    expect(d.ivaIncluido).toBe(true);
  });

  it('porcentaje solo mano de obra', async () => {
    const d = desglosePrecioCotizacion(
      cot({ descuento_tipo: 'porcentaje', descuento_alcance: 'mano_obra', descuento_valor: 10, total_clp: 76000 }),
    );
    expect(d.descuentoClp).toBe(4000);
    expect(d.descuentoEtiqueta).toBe('Descuento 10% · solo mano de obra');
  });

  it('monto sobre el servicio completo', async () => {
    const d = desglosePrecioCotizacion(
      cot({ descuento_tipo: 'monto', descuento_alcance: 'total', descuento_valor: 5000, total_clp: 75000 }),
    );
    expect(d.descuentoClp).toBe(5000);
    expect(d.descuentoEtiqueta).toBe('Descuento · servicio completo');
  });

  it('alcance por defecto es mano de obra, igual que el backend', async () => {
    const d = desglosePrecioCotizacion(cot({ descuento_tipo: 'monto', descuento_valor: 3000, total_clp: 77000 }));
    expect(d.descuentoEtiqueta).toBe('Descuento · solo mano de obra');
  });

  it('vista previa sin tipo usa la etiqueta del backend para el alcance', async () => {
    const d = desglosePrecioCotizacion({
      ...cot({ descuento_clp: 4000, total_clp: 76000 }),
      descuento_etiqueta: 'Descuento 10% sobre total',
    });
    expect(d.descuentoEtiqueta).toBe('Descuento 10% · servicio completo');
  });

  it('agrupa mano de obra y repuestos con cantidades', async () => {
    const d = desglosePrecioCotizacion(cot());
    expect(d.grupos.map((g) => g.id)).toEqual(['mano_obra', 'repuestos']);
    expect(d.grupos[1].cantidad).toBe(2);
    expect(d.grupos[1].items[1].detalle).toBe('2 unidades');
    expect(d.grupos[1].subtotal).toBe(40000);
  });

  it('vista previa con líneas editadas y totales guardados desactualizados: subtotal, descuento y total cuadran', () => {
    // La línea de mano de obra pasó de 20.000 a 25.000, pero el mock guardó el descuento y total anteriores.
    const editada = {
      ...cot({
        mano_obra_clp: 60000,
        mano_obra_lineas: [
          { id: 'mo-1', nombre: 'Cambio de aceite y filtro', monto_clp: 25000 },
          { id: 'mo-2', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 },
        ],
        repuestos: [
          { id: 'r1', nombre: 'Aceite', cantidad: 1, precio_unitario_clp: 34000 },
          { id: 'r2', nombre: 'Filtro', cantidad: 1, precio_unitario_clp: 8000 },
          { id: 'r3', nombre: 'Pastillas', cantidad: 1, precio_unitario_clp: 38900 },
        ],
        descuento_clp: 13590,
        total_clp: 122310,
      }),
      descuento_etiqueta: 'Descuento 10% sobre total',
    };
    const d = desglosePrecioCotizacion(editada);
    expect(d.subtotal).toBe(140900);
    expect(d.descuentoClp).toBe(14090);
    expect(d.total).toBe(126810);
    expect((d.subtotal || 0) - d.descuentoClp).toBe(d.total);
    expect((d.neto || 0) + (d.iva || 0)).toBe(d.total);
  });

  it('con tipo conocido recalcula el descuento desde las líneas aunque el total guardado esté viejo', () => {
    const d = desglosePrecioCotizacion(
      cot({ descuento_tipo: 'porcentaje', descuento_alcance: 'mano_obra', descuento_valor: 10, descuento_clp: 1000, total_clp: 1 }),
    );
    expect(d.descuentoClp).toBe(4000);
    expect(d.total).toBe(76000);
  });
});

describe('DesgloseCotizacionMinimal', () => {
  const conDescuento = () =>
    cot({ descuento_tipo: 'porcentaje', descuento_alcance: 'total', descuento_valor: 10, total_clp: 72000 });

  it('muestra subtotal, descuento con alcance, IVA incluido y total', async () => {
    const { getByTestId, getByText } = await render(<DesgloseCotizacionMinimal cotizacion={conDescuento()} />);
    expect(getByTestId('desglose-cotizacion-subtotal').props.children).toBe('$80.000');
    expect(getByText('Descuento 10% · servicio completo')).toBeTruthy();
    expect(getByTestId('desglose-cotizacion-descuento').props.children).toBe('−$8.000');
    expect(getByTestId('desglose-cotizacion-iva').props.children).toBe('$11.496');
    expect(getByTestId('desglose-cotizacion-neto').props.children).toBe('$60.504');
    expect(getByTestId('desglose-cotizacion-total').props.children).toBe('$72.000');
  });

  it('sin descuento no muestra la fila de descuento', async () => {
    const { queryByTestId } = await render(<DesgloseCotizacionMinimal cotizacion={cot()} />);
    expect(queryByTestId('desglose-cotizacion-descuento')).toBeNull();
  });

  it('colapsado por defecto muestra cantidad y subtotal, y se abre al tocar', async () => {
    const { getByTestId, getByText, queryByText } = await render(<DesgloseCotizacionMinimal cotizacion={cot()} />);
    const enc = getByTestId('desglose-cotizacion-repuestos-encabezado');
    expect(enc.props.accessibilityState.expanded).toBe(false);
    expect(getByText('2 ítems')).toBeTruthy();
    expect(queryByText('Líquido')).toBeNull();
    await fireEvent.press(enc);
    expect(getByTestId('desglose-cotizacion-repuestos-encabezado').props.accessibilityState.expanded).toBe(true);
    expect(getByText('Líquido')).toBeTruthy();
  });

  it('expandido por defecto en el resultado del cotizador', async () => {
    const { getByText } = await render(<DesgloseCotizacionMinimal cotizacion={cot()} expandidoPorDefecto />);
    expect(getByText('Líquido')).toBeTruthy();
  });

  it('con un solo ítem no es desplegable', async () => {
    const { queryByTestId } = await render(
      <DesgloseCotizacionMinimal
        cotizacion={cot({ repuestos: [], mano_obra_lineas: [{ id: 'm', nombre: 'Revisión', monto_clp: 20000 }], total_clp: 20000 })}
      />,
    );
    expect(queryByTestId('desglose-cotizacion-mano_obra-encabezado')).toBeNull();
  });

  it('respeta useVerMontos', async () => {
    mockVerMontos = false;
    const { queryByTestId } = await render(<DesgloseCotizacionMinimal cotizacion={conDescuento()} />);
    expect(queryByTestId('desglose-cotizacion-totales')).toBeNull();
    expect(queryByTestId('desglose-cotizacion-total')).toBeNull();
  });
});
