import React from 'react';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CotizadorPasoMinimal, type CotizadorPasoMinimalProps } from '@/components/minimal/CotizadorPasoMinimal';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import { resolverVehiculoAlSeleccionarContacto } from '@/utils/cotizadorMinimal';
import {
  detectarModoDictadoWeb,
  MENSAJE_DICTADO_NO_SOPORTADO,
  mensajeErrorMicrofono,
} from '@/utils/dictadoVoz';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';

const mockInterpretarPedido = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    Easing: {
      out: (v: unknown) => v,
      inOut: (v: unknown) => v,
      cubic: (v: number) => v,
      ease: (v: number) => v,
    },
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
    withRepeat: (v: unknown) => v,
    withSequence: (...args: unknown[]) => args[0],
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
      interpretarPedido: (...args: unknown[]) => mockInterpretarPedido(...args),
    },
  };
});

const FIAT_BRAVO = {
  ...VEHICULO_PATENTE_VACIO,
  patente: 'CJXP98',
  marca: 'FIAT',
  modelo: 'BRAVO SPORT TJET',
  anio: '2010',
  cilindraje: '1.4',
};

function makeProps(overrides: Partial<CotizadorPasoMinimalProps> = {}): CotizadorPasoMinimalProps {
  return {
    visible: true,
    vehiculo: FIAT_BRAVO,
    clienteModo: 'manual',
    onClienteModoChange: jest.fn(),
    contactoSeleccionado: null,
    onSeleccionarContacto: jest.fn(),
    onLimpiarContacto: jest.fn(),
    clienteNombre: '',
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
    onGuardarClienteYModalidad: jest.fn(),
    onPedirEnviar: jest.fn(),
    onCompartirLink: jest.fn(),
    onDescartarBorrador: jest.fn(),
    onAbrirEditorCompleto: jest.fn(),
    onAbrirVistaPrevia: jest.fn(),
    ...overrides,
  };
}

describe('Cotizador flujo completo (orden, vehículo, explicación, sin precio, skeleton y dictado)', () => {
  beforeEach(() => {
    mockInterpretarPedido.mockReset();
    mockInterpretarPedido.mockResolvedValue({
      servicio_interpretado: 'Cambio de pastillas de freno delanteras',
      mano_obra_prevista: ['Cambio de pastillas de freno delanteras'],
      repuestos_a_buscar: ['Pastillas de freno delanteras'],
      sugerencias_posibles: [],
      dudas_iniciales: [],
      vehiculo_resumen: 'FIAT BRAVO SPORT TJET 2010 1.4',
    });
  });

  it('reproducción captura 3: NO pide Datos del cliente antes de cotizar y mantiene vehículo', async () => {
    const onGenerarIa = jest.fn();
    const ui = await render(<CotizadorPasoMinimal {...makeProps({ onGenerarIa })} />);

    await fireEvent.changeText(ui.getByTestId('cotizador-minimal-pedido-input'), 'Cambio de embrague');
    await fireEvent.press(ui.getByTestId('cotizador-minimal-cotizar'));

    expect(onGenerarIa).toHaveBeenCalledTimes(1);
    expect(ui.queryByTestId('cotizador-minimal-sheet-datos')).toBeNull();
    expect(ui.getByText(/FIAT BRAVO SPORT TJET/)).toBeTruthy();
  });

  it('conserva el vehículo cargado al seleccionar un contacto de Mensajes sin patente o con otra patente', () => {
    const sinPatente = resolverVehiculoAlSeleccionarContacto(FIAT_BRAVO, '');
    expect(sinPatente.vehiculo.marca).toBe('FIAT');
    expect(sinPatente.vehiculo.modelo).toBe('BRAVO SPORT TJET');
    expect(sinPatente.vehiculo.patente).toBe('CJXP98');

    const conPatente = resolverVehiculoAlSeleccionarContacto(FIAT_BRAVO, 'ZZZZ99');
    expect(conPatente.vehiculo.patente).toBe('CJXP98');

    const vacio = resolverVehiculoAlSeleccionarContacto(VEHICULO_PATENTE_VACIO, 'ab-cd-12');
    expect(vacio.vehiculo.patente).toBe('ABCD12');
    expect(vacio.patenteDesdeChat).toBe('ABCD12');
  });

  it('muestra vista previa interactiva de lo que se va a cotizar', async () => {
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);
    await fireEvent.changeText(
      ui.getByTestId('cotizador-minimal-pedido-input'),
      'pastillas de frenos delanteras',
    );
    await waitFor(() => {
      expect(ui.getByTestId('cotizador-minimal-plan-previo')).toBeTruthy();
    });
    expect(ui.getByText('ESTO VOY A COTIZAR')).toBeTruthy();
    expect(ui.getByText('Pastillas de freno delanteras')).toBeTruthy();
  });

  it('muestra skeleton con progreso real de búsqueda durante la carga', async () => {
    const ui = await render(
      <CotizadorPasoMinimal
        {...makeProps({
          faseIa: 'precios',
          progresoIa: {
            paso: 'buscando',
            lineas: [
              { nombre: 'Pastillas de freno delanteras', estado: 'buscando' },
            ],
          },
        })}
      />,
    );
    expect(ui.getByTestId('cotizador-minimal-generando')).toBeTruthy();
    expect(ui.getByText('Buscando precio de Pastillas de freno delanteras…')).toBeTruthy();
    expect(ui.getByText('Pastillas de freno delanteras')).toBeTruthy();
  });

  it('muestra explicación, tienda + enlace verificable, sin ítems en $0, y pide cliente recién al final', async () => {
    const onGuardarClienteYModalidad = jest.fn().mockResolvedValue(null);
    const cotExplicada = {
      id: 91,
      conversation: null,
      cliente_nombre: '',
      estado: 'borrador',
      modalidad: 'taller',
      vehiculo_patente: 'CJXP98',
      vehiculo_marca: 'FIAT',
      vehiculo_modelo: 'BRAVO SPORT TJET',
      vehiculo_anio: 2010,
      vehiculo_cilindraje: '1.4',
      servicio_nombre: 'Cambio de pastillas de freno delanteras',
      mano_obra_clp: 35000,
      mano_obra_lineas: [{ id: 'm1', nombre: 'Cambio de pastillas de freno delanteras', monto_clp: 35000 }],
      repuestos: [
        {
          id: 'r1',
          nombre: 'Pastillas de freno delanteras',
          cantidad: 1,
          precio_unitario_clp: 38990,
          casa_repuesto_nombre: 'Autoplanet',
          url_producto: 'https://www.autoplanet.cl/pastillas-fiat-bravo',
          origen: 'pedido',
          estado_sugerencia: 'aceptada',
        },
        {
          id: 'r2',
          nombre: 'Sensor de desgaste',
          cantidad: 1,
          precio_unitario_clp: 0,
          certeza: 'sin_precio',
          motivo_sin_precio: 'No se encontró precio verificado en tienda; ingrésalo manualmente.',
          origen: 'pedido',
          estado_sugerencia: 'aceptada',
        },
      ],
      explicacion_cotizacion: {
        resumen: 'Para «Cambio de pastillas de freno delanteras» se tomaron precios de referencia en Autoplanet.',
        mano_obra_detalle: 'Estimada según complejidad del servicio (~1.5 h de trabajo).',
        origen_precios: { con_tienda: 1, catalogo_o_historial: 0, manual_taller: 0, sin_precio: 1 },
      },
      total_clp: 73990,
    } as unknown as CotizacionCanal;

    const ui = await render(
      <CotizadorPasoMinimal
        {...makeProps({
          cotizacion: cotExplicada,
          puedeEnviar: true,
          puedeEnviarFirme: true,
          onGuardarClienteYModalidad,
        })}
      />,
    );

    expect(ui.getByTestId('cotizador-minimal-explicacion')).toBeTruthy();
    expect(ui.getAllByText(/Autoplanet/).length).toBeGreaterThanOrEqual(2);
    expect(ui.getByTestId('cotizador-minimal-rep-link-r1')).toBeTruthy();
    expect(ui.getByText('Sin precio')).toBeTruthy();
    expect(ui.getByText(/No se encontró precio verificado en tienda/)).toBeTruthy();

    // Pide cliente y modalidad recién al intentar enviar
    await fireEvent.press(ui.getByTestId('cotizador-minimal-enviar'));
    expect(ui.getByTestId('cotizador-minimal-sheet-datos')).toBeTruthy();

    // Cambiar modalidad dispara recálculo visible
    await fireEvent.press(ui.getByTestId('cotizador-minimal-lugar-domicilio'));
    expect(onGuardarClienteYModalidad).toHaveBeenCalledWith({ modalidad: 'domicilio' });
  });

  it('dictado: muestra mensaje claro cuando el navegador no tiene soporte en vez de botón muerto', async () => {
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);
    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    expect(ui.getByTestId('cotizador-minimal-dictado-error')).toBeTruthy();
    expect(ui.getByText(MENSAJE_DICTADO_NO_SOPORTADO)).toBeTruthy();
    expect(detectarModoDictadoWeb('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('none');
    expect(mensajeErrorMicrofono({ name: 'NotAllowedError' })).toContain('Permite el acceso al micrófono');
  });

  it('dictado: 100% gratuito (teclado iOS en Chrome iPhone, SpeechRecognition en Safari iOS y Android/Desktop)', () => {
    const { Platform } = require('react-native');
    const origOs = Platform.OS;
    const origWindow = global.window;
    const origNavigator = global.navigator;
    try {
      Platform.OS = 'web';
      (global as unknown as Record<string, unknown>).window = {
        webkitSpeechRecognition: function MockSpeech() {},
        SpeechRecognition: function MockSpeech() {},
      };
      (global as unknown as Record<string, unknown>).navigator = {
        mediaDevices: { getUserMedia: jest.fn() },
      };
      // Chrome en iPhone (WKWebView) va directo al dictado gratuito del teclado
      expect(
        detectarModoDictadoWeb('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/131.0'),
      ).toBe('teclado_ios');
      // Safari en iPhone usa webkitSpeechRecognition gratuito
      expect(
        detectarModoDictadoWeb('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'),
      ).toBe('speech');
      // Android Chrome / Desktop usa SpeechRecognition gratuito
      expect(
        detectarModoDictadoWeb('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0'),
      ).toBe('speech');
    } finally {
      Platform.OS = origOs;
      (global as unknown as Record<string, unknown>).window = origWindow;
      (global as unknown as Record<string, unknown>).navigator = origNavigator;
    }
  });
});
