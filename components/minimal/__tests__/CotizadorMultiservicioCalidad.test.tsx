jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { out: () => () => 0, cubic: () => 0 },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: (v: number) => ({ value: v }),
    withTiming: (v: number) => v,
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));

import React from 'react';
import { render } from '@testing-library/react-native';

import { DesgloseCotizacionMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import type { FuenteDesglose } from '@/utils/desgloseCotizacionMinimal';
import { totalesDesdeLineas } from '@/utils/totalesCotizacion';

describe('Cotizador multiservicio — calidad de desglose, totales y pendientes', () => {
  it('etiqueta Subtotal (IVA incl.) sobre Neto e IVA 19% (incluido) sin ambigüedad', async () => {
    const cotizacion = {
      repuestos: [
        {
          id: 'rep-1',
          nombre: 'Pastillas de freno delanteras Bosch',
          cantidad: 1,
          precio_unitario_clp: 35087,
          origen: 'pedido' as const,
          estado_sugerencia: 'aceptada' as const,
        },
        {
          id: 'rep-2',
          nombre: 'Kit de embrague Valeo',
          cantidad: 1,
          precio_unitario_clp: 188500,
          origen: 'pedido' as const,
          estado_sugerencia: 'aceptada' as const,
        },
      ],
      mano_obra_lineas: [
        { id: 'mo-1', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 },
        { id: 'mo-2', nombre: 'Cambio de embrague', monto_clp: 135000 },
      ],
      mano_obra_clp: 170000,
      costo_repuestos_clp: 223587,
      total_clp: 393587,
      totales_completos: true,
    } as unknown as FuenteDesglose;

    const ui = await render(<DesgloseCotizacionMinimal cotizacion={cotizacion} soloTotales />);
    expect(ui.getByText('Subtotal (IVA incl.)')).toBeTruthy();
    expect(ui.getByText('Neto')).toBeTruthy();
    expect(ui.getByText('IVA 19% (incluido)')).toBeTruthy();
  });

  it('marca totales incompletos si una línea de mano de obra está pendiente (nunca $0 silencioso)', () => {
    const res = totalesDesdeLineas({
      repuestos: [
        { id: 'rep-1', nombre: 'Pastillas delanteras', cantidad: 1, precio_unitario_clp: 35087, origen: 'pedido' as const, estado_sugerencia: 'aceptada' },
      ],
      manoObraLineas: [
        { id: 'mo-1', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 },
        { id: 'mo-2', nombre: 'Cambio de embrague', monto_clp: null, precio_pendiente: true },
      ],
    });
    expect(res.totales_completos).toBe(false);
    expect(res.total_clp).toBeNull();
    expect(res.totales_faltantes).toContain('Cambio de embrague');
  });

  it('excluye sugerencias pendientes del total y las suma al aceptarlas sin duplicar margen', () => {
    const repuestosBase = [
      { id: 'rep-1', nombre: 'Pastillas delanteras', cantidad: 1, precio_unitario_clp: 35087, origen: 'pedido' as const, estado_sugerencia: 'aceptada' },
      { id: 'rep-2', nombre: 'Kit de embrague', cantidad: 1, precio_unitario_clp: 188500, origen: 'pedido' as const, estado_sugerencia: 'aceptada' },
      { id: 'sug-1', nombre: 'Retén trasero de cigüeñal', cantidad: 1, precio_unitario_clp: 31200, origen: 'sugerencia', estado_sugerencia: 'pendiente' },
    ];
    const mo = [
      { id: 'mo-1', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 },
      { id: 'mo-2', nombre: 'Cambio de embrague', monto_clp: 135000 },
    ];

    const sinAceptar = totalesDesdeLineas({ repuestos: repuestosBase, manoObraLineas: mo });
    expect(sinAceptar.totales_completos).toBe(true);
    expect(sinAceptar.total_clp).toBe(393587);

    const aceptando = totalesDesdeLineas({
      repuestos: repuestosBase.map((r) => (r.id === 'sug-1' ? { ...r, estado_sugerencia: 'aceptada' } : r)),
      manoObraLineas: mo,
    });
    expect(aceptando.totales_completos).toBe(true);
    expect(aceptando.total_clp).toBe(393587 + 31200);
  });
});
