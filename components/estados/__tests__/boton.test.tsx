import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));

import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { AvisosProvider, useAvisoBreve } from '@/components/estados/avisos';
import { PermisoEnContexto } from '@/components/estados/PermisoEnContexto';
import { Esqueleto, BloqueEsqueleto } from '@/components/estados/esqueleto';
import { faseContenido, useCargaVisible } from '@/components/estados/carga';

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const conArea = (n: React.ReactElement) => <SafeAreaProvider initialMetrics={metricas}>{n}</SafeAreaProvider>;

const avanzar = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };
const montar = async (n: React.ReactElement) => { const v = await render(n); await avanzar(0); return v; };
afterEach(() => jest.useRealTimers());

describe('BotonEnCurso', () => {
  it('en curso muestra indicador, queda ocupado y no envía', async () => {
    const onPress = jest.fn();
    await montar(<BotonEnCurso titulo="Enviar" enCurso onPress={onPress} testID="b" />);
    const b = screen.getByTestId('b');
    expect(screen.getByTestId('b-indicador')).toBeTruthy();
    expect(b.props.accessibilityState).toMatchObject({ disabled: true, busy: true });
    fireEvent.press(b);
    fireEvent.press(b);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('toques repetidos cuentan como uno solo', async () => {
    const onPress = jest.fn();
    await montar(<BotonEnCurso titulo="Enviar" onPress={onPress} testID="b" />);
    fireEvent.press(screen.getByTestId('b'));
    fireEvent.press(screen.getByTestId('b'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

