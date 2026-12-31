import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEnvioConDeshacer } from '@/components/estados/useEnvioConDeshacer';
import { AvisosProvider } from '@/components/estados/avisos';
import { AvisoTardando } from '@/components/estados/AvisoTardando';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const enviar = jest.fn();

function Boton() {
  const { pedirEnvio } = useEnvioConDeshacer(() => enviar());
  return (
    <Pressable testID="enviar" onPress={pedirEnvio}>
      <Text>Enviar</Text>
    </Pressable>
  );
}

async function montar(n: React.ReactElement) {
  const v = await render(<SafeAreaProvider initialMetrics={metricas}>{n}</SafeAreaProvider>);
  await act(async () => { jest.advanceTimersByTime(0); });
  return v;
}

describe('envío retenido con Deshacer', () => {
  beforeEach(() => enviar.mockReset());

  it('no envía antes de 5 s y envía al vencer', async () => {
    await montar(<AvisosProvider><Boton /></AvisosProvider>);
    await act(async () => { fireEvent.press(screen.getByTestId('enviar')); });
    expect(enviar).not.toHaveBeenCalled();
    expect(screen.getByTestId('aviso-deshacer')).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('Deshacer cancela el envío', async () => {
    await montar(<AvisosProvider><Boton /></AvisosProvider>);
    await act(async () => { fireEvent.press(screen.getByTestId('enviar')); });
    await act(async () => { fireEvent.press(screen.getByTestId('aviso-deshacer')); });
    await act(async () => { jest.advanceTimersByTime(6000); });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe('aviso está tardando', () => {
  it('solo aparece cuando visible y permite reintentar', async () => {
    const onReintentar = jest.fn();
    const v = await montar(<AvisoTardando visible={false} onReintentar={onReintentar} />);
    expect(screen.queryByTestId('aviso-tardando')).toBeNull();
    await v.rerender(<SafeAreaProvider initialMetrics={metricas}><AvisoTardando visible onReintentar={onReintentar} /></SafeAreaProvider>);
    await act(async () => { jest.advanceTimersByTime(0); });
    expect(screen.getByText('Está tardando más de lo normal.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('aviso-tardando-reintentar'));
    expect(onReintentar).toHaveBeenCalled();
  });
});
