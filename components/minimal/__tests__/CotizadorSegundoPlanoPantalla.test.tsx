jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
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

import {
  fusionarResultadoSegundoPlano,
  textoBusquedaDetenida,
} from '@/components/minimal/CotizadorPasoMinimal';
import type { RepuestoCotizacion } from '@/services/cotizacionCanalService';

const linea = (id: string, extra: Partial<RepuestoCotizacion> = {}): RepuestoCotizacion =>
  ({ id, nombre: 'Linea ' + id, cantidad: 1, precio_unitario_clp: 1000, ...extra }) as RepuestoCotizacion;

describe('segundo plano en pantalla', () => {
  it('no revive una línea borrada por el taller y sí muestra una línea nueva del servidor', () => {
    const local = [linea('a')];
    const remoto = [
      linea('a'),
      linea('borrada'),
      linea('nueva-sug', { origen: 'sugerencia', estado_sugerencia: 'pendiente' } as Partial<RepuestoCotizacion>),
    ];
    const out = fusionarResultadoSegundoPlano(local, remoto, new Set(['borrada']));
    const ids = out.map((r) => r.id);
    expect(ids).toContain('a');
    expect(ids).not.toContain('borrada');
    expect(ids).toContain('nueva-sug');
    const sug = out.find((r) => r.id === 'nueva-sug') as { estado_sugerencia?: string };
    expect(sug.estado_sugerencia).toBe('pendiente');
  });

  it('al detenerse la consulta automática dice qué falta y cómo confirmarlo a mano', () => {
    const cot = { metadata: { completitud: { que_falta: ['Mano de obra pendiente: Servicio A', 'Repuesto B: ficha/precio verificable pendiente'] } } };
    const txt = textoBusquedaDetenida(cot as never, 2);
    expect(txt).toContain('se detuvo');
    expect(txt).toContain('Servicio A');
    expect(txt).toContain('Repuesto B');
    expect(txt).toContain('Confirmar precios');
    expect(txt).not.toContain('Seguimos buscando');
  });
});
