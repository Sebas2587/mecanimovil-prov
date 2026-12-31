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

describe('faseContenido y carga visible', () => {
  it('vacío solo si terminó bien sin datos; si falla es error', () => {
    expect(faseContenido({ cargando: false, error: false, cantidad: 0 })).toBe('vacio');
    expect(faseContenido({ cargando: false, error: true, cantidad: 0 })).toBe('error');
    expect(faseContenido({ cargando: true, error: false, cantidad: 0 })).toBe('carga');
    expect(faseContenido({ cargando: true, error: true, cantidad: 3 })).toBe('contenido');
  });

  it('no muestra la carga si dura menos de 300 ms y la mantiene 400 ms', async () => {
    const { result, rerender } = await renderHook(({ c }: { c: boolean }) => useCargaVisible(c), { initialProps: { c: true } });
    await avanzar(200);
    await rerender({ c: false });
    expect(result.current.visible).toBe(false);

    await rerender({ c: true });
    await avanzar(300);
    expect(result.current.visible).toBe(true);
    await rerender({ c: false });
    await avanzar(200);
    expect(result.current.visible).toBe(true);
    await avanzar(250);
    expect(result.current.visible).toBe(false);
  });

  it('avisa si tarda más de 10 s', async () => {
    const { result } = await renderHook(() => useCargaVisible(true));
    await avanzar(10_000);
    expect(result.current.tarde).toBe(true);
  });
});

