import React from 'react';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
import { render, fireEvent } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { DetalleCotizacionMinimal } from '@/components/minimal/DetalleCotizacionMinimal';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    FadeIn: { duration: () => undefined },
    useReducedMotion: () => true,
    Easing: { out: () => undefined, cubic: undefined },
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (v: unknown) => v,
  };
});
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));
jest.mock('@/components/cotizacion/RegistrarCompraCard', () => ({
  RegistrarCompraCard: () => null,
}));

let mockVerMontos = true;
jest.mock('@/hooks/useVerMontos', () => ({
  useVerMontos: () => mockVerMontos,
}));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function cot(parcial: Partial<CotizacionCanal> = {}): CotizacionCanal {
  return {
    id: 1042,
    conversation: 5,
    estado: 'enviada',
    modalidad: 'taller',
    numero_publico: '1042',
    share_url: 'https://mecanimovil.cl/c/abc',
    vehiculo_marca: 'Toyota',
    vehiculo_modelo: 'Yaris',
    vehiculo_anio: 2019,
    vehiculo_cilindraje: '1.5',
    vehiculo_patente: 'JKRT42',
    vehiculo_vin: '',
    tipo_motor: '',
    tipo_motor_label: '',
    aviso_motor: '',
    servicio_nombre: 'Pastillas de freno delanteras',
    descripcion_problema: '',
    cliente_nombre: 'Camila Rojas',
    mano_obra_clp: 35000,
    mano_obra_lineas: [{ id: 'mo-1', nombre: 'Cambio de pastillas', monto_clp: 35000 }],
    repuestos: [
      { id: 'r1', nombre: 'Pastillas delanteras', cantidad: 1, precio_unitario_clp: 38900 },
      { id: 'r2', nombre: 'Líquido de frenos', cantidad: 1, precio_unitario_clp: 8500 },
    ],
    costo_repuestos_clp: 47400,
    total_clp: 82400,
    totales_completos: true,
    creado_en: '2026-12-29T13:15:00Z',
    enviada_en: '2026-12-29T13:24:00Z',
    ...parcial,
  } as CotizacionCanal;
}

function propsBase(c: CotizacionCanal = cot()) {
  return {
    cotizacion: c,
    titulo: 'Cotización N.º 1042',
    guardando: false,
    accionLead: false,
    trabajoEntregado: false,
    tieneHorarioAgendado: Boolean(c.tiene_horario_agendado),
    onVolver: jest.fn(),
    onReenviar: jest.fn(),
    onRecordarWhatsApp: jest.fn(),
    onCopiarLink: jest.fn(),
    onVerComoCliente: jest.fn(),
    onVerConversacion: jest.fn(),
    onMarcarAceptada: jest.fn(),
    onCorregir: jest.fn(),
    onCerrarCaso: jest.fn(),
    onAgendarCita: jest.fn(),
    onVerCita: jest.fn(),
    onVerTrabajo: jest.fn(),
    onCotizacionAdicional: jest.fn(),
    onAbrirEditorCompleto: jest.fn(),
  };
}

describe('DetalleCotizacionMinimal', () => {
  beforeEach(() => {
    mockVerMontos = true;
  });

  it('muestra Enviada con resumen, seguimiento desplegable y acciones en ···', async () => {
    const props = propsBase();
    const { getByTestId, queryByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <DetalleCotizacionMinimal {...props} />
      </SafeAreaProvider>,
    );

    expect(getByTestId('detalle-minimal-estado-titulo').props.children).toBe('Enviada');
    expect(getByTestId('detalle-minimal-desglose-total').props.children).toBe('$82.400');
    expect(queryByTestId('detalle-minimal-seguimiento-lista')).toBeNull();

    await fireEvent.press(getByTestId('detalle-minimal-seguimiento-toggle'));
    expect(getByTestId('detalle-minimal-seguimiento-lista')).toBeTruthy();
    expect(getByText('Aún sin abrir')).toBeTruthy();

    await fireEvent.press(getByTestId('detalle-minimal-reenviar'));
    expect(props.onReenviar).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('detalle-minimal-marcar-aprobada'));
    expect(props.onMarcarAceptada).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('detalle-minimal-opciones'));
    expect(getByTestId('detalle-minimal-sheet-opciones')).toBeTruthy();
    await fireEvent.press(getByTestId('detalle-minimal-opt-editor'));
    expect(props.onAbrirEditorCompleto).toHaveBeenCalledTimes(1);
  });

  it('en estado aceptada sin horario muestra CTA Agendar cita', async () => {
    const props = propsBase(cot({ estado: 'aceptada', cita_personal_id: 99, aceptada_en: '2026-12-29T14:00:00Z' }));
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <DetalleCotizacionMinimal {...props} />
      </SafeAreaProvider>,
    );
    expect(getByTestId('detalle-minimal-estado-titulo').props.children).toBe('Aprobada');
    await fireEvent.press(getByTestId('detalle-minimal-agendar'));
    expect(props.onAgendarCita).toHaveBeenCalledTimes(1);
  });

  it('oculta montos cuando el mecánico no tiene permiso de finanzas', async () => {
    mockVerMontos = false;
    const props = propsBase();
    const { queryByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <DetalleCotizacionMinimal {...props} />
      </SafeAreaProvider>,
    );
    expect(queryByTestId('detalle-minimal-desglose-total')).toBeNull();
    expect(getByText(/permiso de finanzas/i)).toBeTruthy();
  });
});
