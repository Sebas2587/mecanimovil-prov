import React from 'react';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CotizadorPasoMinimal, type CotizadorPasoMinimalProps } from '@/components/minimal/CotizadorPasoMinimal';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

const mockConfirmarDuda = jest.fn();
const mockDecidirSugerencia = jest.fn();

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
    useSharedValue: (value: number) =>
      require('react').useRef({
        value,
        set(next: number) {
          this.value = next;
        },
      }).current,
    withTiming: (v: unknown) => v,
  };
});

jest.mock('lucide-react-native', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: () => (props: Record<string, unknown>) => ReactLib.createElement(View, props),
    },
  );
});

jest.mock('@/components/minimal/fuente', () => ({
  useFuenteMinimal: () => false,
}));

jest.mock('@/hooks/useChatInboxQuery', () => ({
  useChatInboxQuery: () => ({ data: [], isPending: false }),
}));

jest.mock('@/components/forms/ChileAddressField', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/services/cotizacionCanalService', () => {
  const actual = jest.requireActual('@/services/cotizacionCanalService');
  return {
    ...actual,
    __esModule: true,
    default: {
      ...actual.default,
      confirmarDuda: (...args: unknown[]) => mockConfirmarDuda(...args),
      decidirSugerencia: (...args: unknown[]) => mockDecidirSugerencia(...args),
    },
  };
});

function baseProps(overrides: Partial<CotizadorPasoMinimalProps> = {}): CotizadorPasoMinimalProps {
  return {
    visible: true,
    vehiculo: {
      ...VEHICULO_PATENTE_VACIO,
      patente: 'ABCD12',
      marca: 'Mazda',
      modelo: 'CX-5',
      anio: '2020',
      cilindraje: '2.0 L',
    },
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
    cotizacion: null,
    shareUrl: null,
    puedeEnviar: false,
    puedeEnviarFirme: false,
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
  };
}

describe('CotizadorPasoMinimal', () => {
  beforeEach(() => {
    mockConfirmarDuda.mockReset();
    mockDecidirSugerencia.mockReset();
  });

  it('muestra pedido, generando en una sola línea, y aclaración con confirmación única', async () => {
    const onPedidoChange = jest.fn();
    const onGenerarIa = jest.fn();
    const onCotizacionChange = jest.fn();

    const ui = await render(
      <CotizadorPasoMinimal {...baseProps({ onPedidoChange, onGenerarIa })} />,
    );

    await fireEvent.changeText(
      ui.getByTestId('cotizador-minimal-pedido-input'),
      'Cambio de aceite y pastillas de freno',
    );
    expect(onPedidoChange).toHaveBeenCalledWith('Cambio de aceite y pastillas de freno', '');

    await fireEvent.press(ui.getByTestId('cotizador-minimal-cotizar'));
    expect(onGenerarIa).toHaveBeenCalledTimes(1);

    await ui.rerender(
      <CotizadorPasoMinimal {...baseProps({ faseIa: 'precios' })} />,
    );
    expect(ui.getByTestId('cotizador-minimal-generando')).toBeTruthy();

    const cotConDuda = {
      id: 42,
      conversation: null,
      estado: 'borrador',
      servicio_nombre: 'Cambio de aceite y pastillas',
      mano_obra_clp: 45000,
      mano_obra_lineas: [{ id: 'm1', nombre: 'Mano de obra', monto_clp: 45000 }],
      repuestos: [
        { id: 'r1', nombre: 'Aceite 5W-30', cantidad: 1, precio_unitario_clp: 34000, origen: 'pedido' },
      ],
      dudas: [{ id: 'd1', texto: '¿Cambiamos pastillas delanteras o traseras?', confirmada: false }],
    } as unknown as CotizacionCanal;

    mockConfirmarDuda.mockResolvedValueOnce({
      ...cotConDuda,
      dudas: [{ id: 'd1', texto: '¿Cambiamos pastillas delanteras o traseras?', confirmada: true }],
    });

    await ui.rerender(
      <CotizadorPasoMinimal
        {...baseProps({ cotizacion: cotConDuda, onCotizacionChange })}
      />,
    );
    expect(ui.getByTestId('cotizador-minimal-aclaracion')).toBeTruthy();

    await fireEvent.press(ui.getByTestId('cotizador-minimal-confirmar-duda'));
    await waitFor(() => {
      expect(mockConfirmarDuda).toHaveBeenCalledWith(42, 'd1');
      expect(onCotizacionChange).toHaveBeenCalledTimes(1);
    });
  });

  it('oculta costo y ganancia por defecto, permite edición en línea y muestra hoja secundaria', async () => {
    const onCotizacionChange = jest.fn();
    const onAbrirEditorCompleto = jest.fn();
    const onPedirEnviar = jest.fn();

    const cot = {
      id: 55,
      conversation: null,
      estado: 'borrador',
      servicio_nombre: 'Cambio de aceite',
      mano_obra_clp: 20000,
      mano_obra_lineas: [{ id: 'm1', nombre: 'Cambio de aceite y filtro', monto_clp: 20000 }],
      repuestos: [
        {
          id: 'r1',
          nombre: 'Aceite sintético 5W-30',
          cantidad: 1,
          precio_unitario_clp: 34000,
          costo_unitario_clp: 25000,
          certeza: 'confirmado',
          origen: 'pedido',
        },
      ],
      total_clp: 54000,
      puede_enviar_firme: true,
    } as unknown as CotizacionCanal;

    const ui = await render(
      <CotizadorPasoMinimal
        {...baseProps({
          cotizacion: cot,
          puedeEnviar: true,
          puedeEnviarFirme: true,
          onCotizacionChange,
          onAbrirEditorCompleto,
          onPedirEnviar,
        })}
      />,
    );

    expect(ui.getByTestId('cotizador-minimal-resultado')).toBeTruthy();
    expect(ui.queryByTestId('cotizador-minimal-margen-detalle')).toBeNull();

    await fireEvent.press(ui.getByTestId('cotizador-minimal-opciones'));
    await fireEvent.press(ui.getByTestId('cotizador-minimal-margen-toggle'));
    expect(ui.getByTestId('cotizador-minimal-margen-detalle')).toBeTruthy();

    await fireEvent.press(ui.getByTestId('cotizador-minimal-mo-m1'));
    await fireEvent.changeText(ui.getByTestId('cotizador-minimal-edit-monto'), '25000');
    await fireEvent.press(ui.getByTestId('cotizador-minimal-edit-guardar'));
    expect(onCotizacionChange).toHaveBeenCalledWith(
      expect.objectContaining({ mano_obra_clp: 25000 }),
    );

    await fireEvent.press(ui.getByTestId('cotizador-minimal-opciones'));
    expect(ui.getByTestId('cotizador-minimal-sheet-acciones')).toBeTruthy();
    await fireEvent.press(ui.getByTestId('cotizador-minimal-abrir-editor'));
    expect(onAbrirEditorCompleto).toHaveBeenCalledTimes(1);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-enviar'));
    expect(onPedirEnviar).toHaveBeenCalledWith('cotizacion');
  });
});
