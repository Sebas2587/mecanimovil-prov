import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { AgenteSheet } from '@/components/agente-taller/AgenteSheet';
import { elegirDestino, PUNTOS } from '@/components/agente-taller/snap';
import { haptics } from '@/utils/haptics';

jest.mock('@/utils/haptics', () => ({ haptics: { ligero: jest.fn(), seleccion: jest.fn() } }));

let mockMovimientoReducido = false;
const mockResorte = jest.fn((v: number) => v);
jest.mock('react-native-gesture-handler', () => {
  const gesto: Record<string, unknown> = {};
  for (const nombre of ['activeOffsetY', 'onStart', 'onUpdate', 'onEnd', 'onFinalize']) {
    gesto[nombre] = (arg: unknown) => {
      mockGesto[nombre] = arg;
      return gesto;
    };
  }
  return {
    Gesture: { Pan: () => gesto },
    GestureDetector: ({ children }: { children: unknown }) => children,
  };
});
const mockGesto: Record<string, any> = {};
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    runOnJS: (fn: unknown) => fn,
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => mockMovimientoReducido,
    useSharedValue: (value: number) => require('react').useRef({ value }).current,
    withSpring: (v: number) => mockResorte(v),
    withTiming: (v: number) => v,
  };
});

const H = 700;

describe('hoja del agente', () => {
  it('queda en el punto más cercano', () => {
    expect(elegirDestino(H * 0.66, 0, H)).toBeCloseTo(H * PUNTOS[1]);
    expect(elegirDestino(H * 0.9, 0, H)).toBeCloseTo(H * PUNTOS[2]);
  });

  it('un tirón corto pasa al punto siguiente', () => {
    expect(elegirDestino(H * 0.7, -900, H)).toBeCloseTo(H * PUNTOS[2]);
    expect(elegirDestino(H * 0.66, 900, H)).toBeCloseTo(H * PUNTOS[0]);
  });

  it('se cierra al arrastrarla bajo el punto menor', () => {
    expect(elegirDestino(H * 0.2, 0, H)).toBe('cerrar');
    expect(elegirDestino(H * PUNTOS[0], 2500, H)).toBe('cerrar');
  });

  it('tiene asa accesible que cambia la altura con háptica', async () => {
    const vista = await render(
          <AgenteSheet onCerrar={jest.fn()}><Text>contenido</Text></AgenteSheet>,
        );
    await fireEvent(vista.getByTestId('agente-area'), 'layout', { nativeEvent: { layout: { height: H } } });
      await fireEvent.press(vista.getByLabelText('Cambiar tamaño del panel'));
    expect(haptics.seleccion).toHaveBeenCalled();
    expect(vista.getByText('contenido')).toBeTruthy();
  });

  it('al arrastrar sigue el dedo, se asienta en el punto superior y cierra al bajarla', async () => {
    const onCerrar = jest.fn();
    const vista = await render(<AgenteSheet onCerrar={onCerrar}><Text>contenido</Text></AgenteSheet>);
    await fireEvent(vista.getByTestId('agente-area'), 'layout', { nativeEvent: { layout: { height: H } } });
    jest.mocked(haptics.seleccion).mockClear();
    mockGesto.onStart();
    mockGesto.onUpdate({ translationY: -250 });
    mockGesto.onEnd({ velocityY: -900 });
    expect(haptics.ligero).toHaveBeenCalled();
    // El click que llega justo después del arrastre se ignora.
    await fireEvent.press(vista.getByLabelText('Cambiar tamaño del panel'));
    expect(haptics.seleccion).not.toHaveBeenCalled();
    mockGesto.onStart();
    mockGesto.onUpdate({ translationY: 2000 });
    mockGesto.onEnd({ velocityY: 1500 });
    expect(onCerrar).toHaveBeenCalled();
  });

  it('usa resorte al subir y lo omite con movimiento reducido', async () => {
    const montar = async () => {
      const vista = await render(
          <AgenteSheet onCerrar={jest.fn()}><Text>contenido</Text></AgenteSheet>,
        );
      await fireEvent(vista.getByTestId('agente-area'), 'layout', { nativeEvent: { layout: { height: H } } });
      await fireEvent.press(vista.getByLabelText('Cambiar tamaño del panel'));
    };
    mockResorte.mockClear();
    await montar();
    expect(mockResorte).toHaveBeenCalled();
    mockResorte.mockClear();
    mockMovimientoReducido = true;
    await montar();
    expect(mockResorte).not.toHaveBeenCalled();
  });
});
