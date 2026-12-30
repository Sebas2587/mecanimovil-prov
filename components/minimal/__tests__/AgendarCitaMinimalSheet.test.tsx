import React from 'react';
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    FadeIn: { duration: () => undefined },
    Easing: { out: () => undefined, cubic: undefined },
    useReducedMotion: () => true,
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (v: unknown) => v,
  };
});
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { AgendarCitaMinimalSheet } from '@/components/minimal/AgendarCitaMinimalSheet';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));
jest.mock('@/hooks/useEquipoTallerQuery', () => ({
  useEquipoTallerQuery: () => ({ data: { miembros: [] } }),
}));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));

const mockValidar = jest.fn();
const mockActualizar = jest.fn();
const mockObtenerCita = jest.fn();
jest.mock('@/services/agendaProveedorService', () => ({
  agendaProveedorService: {
    obtenerCita: (...args: unknown[]) => mockObtenerCita(...args),
    validarSlot: (...args: unknown[]) => mockValidar(...args),
    actualizarCita: (...args: unknown[]) => mockActualizar(...args),
    obtenerCitasActivas: jest.fn().mockResolvedValue({ success: true, data: [] }),
  },
}));

jest.mock('@/services/disponibilidadProveedorService', () => ({
  obtenerDiasDisponiblesAgenda: jest.fn().mockResolvedValue({
    fechas_disponibles: ['2027-01-06', '2027-01-07'],
  }),
  obtenerDisponibilidadConDuracion: jest.fn().mockResolvedValue({
    proveedor_disponible: true,
    grilla_horaria: ['09:00', '10:30', '12:00', '15:00', '16:30', '17:30'],
    slots_disponibles: [
      { hora: '09:00' },
      { hora: '10:30' },
      { hora: '12:00' },
      { hora: '16:30' },
      { hora: '17:30' },
    ],
  }),
}));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function marco(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <SafeAreaProvider initialMetrics={metricas}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </SafeAreaProvider>
  );
}

const cotDemo = {
  id: 1042,
  estado: 'aceptada',
  modalidad: 'taller',
  cita_personal_id: 901,
  cliente_nombre: 'Camila Rojas',
  vehiculo_marca: 'Toyota',
  vehiculo_modelo: 'Yaris',
  vehiculo_anio: 2019,
  vehiculo_cilindraje: '1.5 L',
  vehiculo_patente: 'JKRT42',
  servicio_nombre: 'Pastillas de freno delanteras',
  total_clp: 82400,
  totales_completos: true,
  repuestos: [],
  mano_obra_clp: 35000,
  costo_repuestos_clp: 47400,
} as unknown as CotizacionCanal;

describe('AgendarCitaMinimalSheet', () => {
  beforeEach(() => {
    mockObtenerCita.mockResolvedValue({
      success: true,
      data: {
        id: 901,
        tipo_servicio: 'taller',
        duracion_minutos: 60,
        detalle: {
          cliente_nombre: 'Camila Rojas',
          vehiculo_marca: 'Toyota',
          vehiculo_modelo: 'Yaris',
          vehiculo_patente: 'JKRT42',
          servicio_nombre: 'Pastillas de freno delanteras',
        },
      },
    });
    mockValidar.mockResolvedValue({ success: true, data: { valido: true } });
    mockActualizar.mockResolvedValue({ success: true, data: { id: 901 } });
  });

  it('marca ocupada solo la hora ocupada y confirma mostrando Agendada', async () => {
    const onAgendada = jest.fn();
    const view = await render(
      marco(
        <AgendarCitaMinimalSheet
          visible
          cotizacion={cotDemo}
          citaId={901}
          onClose={jest.fn()}
          onAgendada={onAgendada}
        />,
      ),
    );

    await waitFor(() => expect(view.getByTestId('agendar-minimal-hora-10:30')).toBeTruthy());
    expect(view.getByTestId('agendar-minimal-hora-15:00').props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(view.getByTestId('agendar-minimal-hora-10:30'));
    await fireEvent.press(view.getByTestId('agendar-minimal-confirmar'));

    await waitFor(() => expect(view.getByTestId('agendada-minimal-confirmacion')).toBeTruthy());
    expect(mockActualizar).toHaveBeenCalledTimes(1);
    expect(onAgendada).toHaveBeenCalledWith(expect.objectContaining({ hora: '10:30', citaId: 901 }));
  });
});
