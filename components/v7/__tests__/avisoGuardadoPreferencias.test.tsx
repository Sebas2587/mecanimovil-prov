import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Preferencias from '@/app/preferencias-notificaciones';
import { AvisosProvider } from '@/components/estados/avisos';

const PREFS = { push_operativo: true, aviso_enlace_abierto: false, aviso_aprobacion: true, aviso_solicitud_hora: true, aviso_trabajo_extra: true, aviso_pago: true, aviso_trabajo_asignado: true, silencio_activo: false, silencio_desde: '20:00', silencio_hasta: '08:00', ocultar_bloqueada: false, rol: 'mandante' };
const mockGuardar = jest.fn(async (c: object) => ({ ...PREFS, ...c }));
jest.mock('@/services/notificacionesV7Service', () => ({
  obtenerPreferenciasAvisos: async () => PREFS,
  guardarPreferenciasAvisos: (c: object) => mockGuardar(c),
}));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn(), back: jest.fn() }, useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ rolTaller: 'mandante' }) }));
jest.mock('@/hooks/useSenalRed', () => ({ useSenalRed: () => true }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/components/v7/HojaHorarioSilencio', () => ({ HojaHorarioSilencio: () => null }));

const metricas = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('Preferencias: aviso breve Guardado', () => {
  it('muestra «Guardado» 4 s después de guardar un cambio', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <AvisosProvider><Preferencias /></AvisosProvider>
      </SafeAreaProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('v7-pref-aviso_aprobacion')).toBeTruthy());
    await act(async () => { fireEvent(screen.getByTestId('v7-pref-aviso_aprobacion'), 'valueChange', false); });
    await waitFor(() => expect(mockGuardar).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('aviso-breve')).toBeTruthy());
    expect(screen.getByText('Guardado')).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(4000); });
    expect(screen.queryByTestId('aviso-breve')).toBeNull();
  });
});
