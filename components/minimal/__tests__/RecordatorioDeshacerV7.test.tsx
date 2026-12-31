import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AtencionHoyMinimal } from '@/components/minimal/AtencionHoyMinimal';
import { AvisosProvider } from '@/components/estados/avisos';
import type { ItemHoy } from '@/components/home/hoy21/modelo';

const mockWhatsApp = jest.fn(async () => 'whatsapp');
jest.mock('@/utils/compartirCotizacionCliente', () => ({
  abrirWhatsAppCotizacion: () => mockWhatsApp(),
  mensajeSeguimientoCotizacion: () => 'hola',
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ puede: () => true }) }));
jest.mock('@/hooks/useAgenteIaQueries', () => ({ useAgenteBorradoresPendientesQuery: () => ({ data: { count: 0 } }) }));
jest.mock('@/hooks/useChatInboxQuery', () => ({ useChatInboxQuery: () => ({ data: [] }) }));
jest.mock('@/components/v7/CampanaNotificacionesV7', () => ({ CampanaNotificacionesV7: () => null }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: { View }, FadeIn: { duration: () => undefined }, useReducedMotion: () => true };
});

const item = {
  id: 'cot-1',
  titulo: 'Cambio de aceite',
  principal: { tipo: 'recordar', etiqueta: 'Enviar recordatorio', detalle: '', cotizacion: { id: 1, share_url: 'https://x.test/c/1' } },
  secundarias: [],
} as unknown as ItemHoy;

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function abrir() {
  await render(
    <SafeAreaProvider initialMetrics={metricas}>
      <AvisosProvider><AtencionHoyMinimal items={[item]} /></AvisosProvider>
    </SafeAreaProvider>,
  );
  await act(async () => { jest.advanceTimersByTime(0); });
  await fireEvent.press(screen.getByTestId('tablero-minimal-atencion-toggle'));
  await fireEvent.press(screen.getByTestId('tablero-minimal-atencion-cot-1'));
}

describe('Recordatorio con Deshacer', () => {
  beforeEach(() => mockWhatsApp.mockClear());

  it('retiene el recordatorio 5 s y lo abre si no se deshace', async () => {
    await abrir();
    expect(mockWhatsApp).not.toHaveBeenCalled();
    expect(screen.getByTestId('aviso-deshacer')).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(mockWhatsApp).toHaveBeenCalledTimes(1);
  });
});
