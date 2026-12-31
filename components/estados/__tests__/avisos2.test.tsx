import React from 'react';
import { Pressable, Text } from "react-native";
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

function Disparador({ onDeshacer, alVencer }: { onDeshacer?: () => void; alVencer?: () => void }) {
  const { mostrar } = useAvisoBreve();
  return (
    <Pressable testID="disparar" onPress={() => mostrar(onDeshacer ? { texto: 'Cambios guardados', deshacer: { onDeshacer }, alVencer } : { texto: 'Listo', alVencer })}>
      <Text>disparar</Text>
    </Pressable>
  );
}

describe('avisos breves', () => {
  it('Deshacer ejecuta la acción y no vence el envío', async () => {
    const onDeshacer = jest.fn();
    const alVencer = jest.fn();
    await montar(conArea(<AvisosProvider><Disparador onDeshacer={onDeshacer} alVencer={alVencer} /></AvisosProvider>));
    await act(async () => { fireEvent.press(screen.getByTestId('disparar')); });
    await avanzar(4900);
    expect(screen.getByText('Cambios guardados')).toBeTruthy();
    fireEvent.press(screen.getByTestId('aviso-deshacer'));
    expect(onDeshacer).toHaveBeenCalledTimes(1);
    await avanzar(6000);
    expect(alVencer).not.toHaveBeenCalled();
    expect(screen.queryByText('Cambios guardados')).toBeNull();
  });

});
