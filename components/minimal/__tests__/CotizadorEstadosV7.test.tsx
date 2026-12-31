import React from 'react';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));
import { act, fireEvent, render } from '@testing-library/react-native';
import { CotizadorPasoMinimal, type CotizadorPasoMinimalProps } from '@/components/minimal/CotizadorPasoMinimal';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    Easing: { out: (v: unknown) => v, cubic: (v: number) => v },
    useAnimatedStyle: (fn: () => object) => fn(),
    useReducedMotion: () => true,
    useSharedValue: (value: number) => require('react').useRef({ value, set(next: number) { this.value = next; } }).current,
    withTiming: (v: unknown) => v,
  };
});
jest.mock('lucide-react-native', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return new Proxy({}, { get: () => (props: Record<string, unknown>) => ReactLib.createElement(View, props) });
});
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));
jest.mock('@/hooks/useChatInboxQuery', () => ({ useChatInboxQuery: () => ({ data: [], isPending: false }) }));
jest.mock('@/components/forms/ChileAddressField', () => ({ __esModule: true, default: () => null }));

const cot = {
  id: 55,
  conversation: null,
  estado: 'borrador',
  cliente_nombre: 'Carlos Pérez',
  servicio_nombre: 'Cambio de aceite',
  mano_obra_clp: 20000,
  mano_obra_lineas: [{ id: 'm1', nombre: 'Cambio de aceite y filtro', monto_clp: 20000 }],
  repuestos: [{ id: 'r1', nombre: 'Aceite sintético 5W-30', cantidad: 1, precio_unitario_clp: 34000, costo_unitario_clp: 25000, certeza: 'confirmado', origen: 'pedido' }],
  total_clp: 54000,
  puede_enviar_firme: true,
} as unknown as CotizacionCanal;

function props(overrides: Partial<CotizadorPasoMinimalProps> = {}): CotizadorPasoMinimalProps {
  return {
    visible: true,
    vehiculo: { ...VEHICULO_PATENTE_VACIO, patente: 'ABCD12', marca: 'Mazda', modelo: 'CX-5', anio: '2020', cilindraje: '2.0 L' },
    clienteModo: 'manual',
    onClienteModoChange: jest.fn(),
    contactoSeleccionado: null,
    onSeleccionarContacto: jest.fn(),
    onLimpiarContacto: jest.fn(),
    clienteNombre: 'Carlos Pérez',
    onClienteNombreChange: jest.fn(),
    clienteTelefono: '',
    onClienteTelefonoChange: jest.fn(),
    modalidad: 'taller',
    onModalidadChange: jest.fn(),
    direccion: '',
    direccionValidada: null,
    onDireccionChange: jest.fn(),
    onDireccionValidadaChange: jest.fn(),
    servicioNombre: '',
    descripcion: '',
    onPedidoChange: jest.fn(),
    faseIa: 'idle',
    progresoIa: null,
    cancelandoBusqueda: false,
    creandoManual: false,
    enviando: false,
    ocupado: false,
    errorIa: null,
    cotizacion: cot,
    shareUrl: null,
    puedeEnviar: true,
    puedeEnviarFirme: true,
    pendientesPrecio: 0,
    enviarLabel: 'Enviar cotización',
    onVolverPatente: jest.fn(),
    onCerrar: jest.fn(),
    onGenerarIa: jest.fn(),
    onCrearEnBlanco: jest.fn(),
    onCancelarBusqueda: jest.fn(),
    onCotizacionChange: jest.fn(),
    onPedirEnviar: jest.fn(),
    onCompartirLink: jest.fn(),
    onDescartarBorrador: jest.fn(),
    onAbrirEditorCompleto: jest.fn(),
    onAbrirVistaPrevia: jest.fn(),
    ...overrides,
  } as CotizadorPasoMinimalProps;
}

describe('Cotizador: botón en curso', () => {
  it('Enviar muestra el indicador mientras se envía', async () => {
    const ui = await render(<CotizadorPasoMinimal {...props({ enviando: true })} />);
    expect(ui.getByTestId('cotizador-minimal-enviar-indicador')).toBeTruthy();
    expect(ui.getByText('Enviando…')).toBeTruthy();
  });

  it('Guardar cliente muestra el indicador mientras guarda', async () => {
    let terminar: (v: null) => void = () => {};
    const guardar = jest.fn(() => new Promise<null>((res) => { terminar = res; }));
    const ui = await render(<CotizadorPasoMinimal {...props({ onGuardarClienteYModalidad: guardar })} />);
    await fireEvent.press(ui.getByTestId('cotizador-minimal-editar-cliente'));
    await act(async () => { fireEvent.press(ui.getByTestId('cotizador-minimal-datos-continuar')); });
    expect(guardar).toHaveBeenCalled();
    expect(ui.getByTestId('cotizador-minimal-guardar-indicador')).toBeTruthy();
    expect(ui.getByText('Guardando…')).toBeTruthy();
    await act(async () => { terminar(null); });
  });

  it('Enviar no muestra el indicador en reposo', async () => {
    const ui = await render(<CotizadorPasoMinimal {...props()} />);
    expect(ui.queryByTestId('cotizador-minimal-enviar-indicador')).toBeNull();
  });
});
