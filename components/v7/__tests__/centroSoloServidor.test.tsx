import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
  useFocusEffect: () => undefined,
  useLocalSearchParams: () => ({}),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ esMecanicoEquipo: false, usuario: { id: 7 } }),
}));
const mockAlertas = [
  { id: 'mp', tipo: 'mercado_pago_no_configurado', titulo: 'Conecta Mercado Pago', mensaje: 'Para cobrar', leida: false },
];
jest.mock('@/context/AlertsContext', () => ({
  useAlerts: () => ({ alertasVisibles: mockAlertas, alertasNoLeidas: 1, marcarComoLeida: jest.fn() }),
}));
jest.mock('@/hooks/useSenalRed', () => ({ useSenalRed: () => true }));
const mockListar = jest.fn();
jest.mock('@/services/notificacionesV7Service', () => ({
  ...jest.requireActual('@/services/notificacionesV7Service'),
  listarNotificaciones: () => mockListar(),
}));

import NotificacionesScreen from '@/app/notificaciones';

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return await render(
    <SafeAreaProvider initialMetrics={metricas}>
      <QueryClientProvider client={qc}>
        <NotificacionesScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

describe('centro de notificaciones v7: solo avisos del servidor', () => {
  beforeEach(() => mockListar.mockReset());

  it('muestra los avisos del servidor y no las alertas de configuración', async () => {
    mockListar.mockResolvedValue([
      { id: 1, titulo: 'Camila aprobó una parte', mensaje: 'Toyota Yaris', leida: false, fecha_creacion: new Date().toISOString(), tipo: 'aprobacion', data: {} },
    ]);
    await montar();
    await waitFor(() => expect(screen.getByText('Camila aprobó una parte')).toBeTruthy());
    expect(screen.queryByText('Conecta Mercado Pago')).toBeNull();
  });

  it('sin avisos del servidor queda vacío aunque haya alertas de configuración', async () => {
    mockListar.mockResolvedValue([]);
    await montar();
    await waitFor(() => expect(screen.getByText('No tienes avisos')).toBeTruthy());
    await waitFor(() => expect(screen.queryByText('Conecta Mercado Pago')).toBeNull());
    expect(screen.queryByText('Camila aprobó una parte')).toBeNull();
  });

  it('si el servidor falla muestra el error con reintentar', async () => {
    mockListar.mockRejectedValue(new Error('falló'));
    await montar();
    await waitFor(() => expect(screen.getByText(/Reintentar/i)).toBeTruthy());
    expect(screen.queryByText('Conecta Mercado Pago')).toBeNull();
  });
});
