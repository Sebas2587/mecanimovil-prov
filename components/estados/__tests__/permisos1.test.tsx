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

describe('permisos en contexto', () => {
  it('pide el permiso y ofrece alternativa', async () => {
    const onPermitir = jest.fn();
    const onAlternativa = jest.fn();
    const v = await montar(<PermisoEnContexto tipo="microfono" onPermitir={onPermitir} onAlternativa={onAlternativa} />);
    console.log('DBG', v.toJSON() === null);
    fireEvent.press(screen.getByTestId('permiso-permitir'));
    fireEvent.press(screen.getByTestId('permiso-alternativa'));
    expect(onPermitir).toHaveBeenCalled();
    expect(onAlternativa).toHaveBeenCalled();
    expect(screen.getByText('Escribir en su lugar')).toBeTruthy();
  });

});
