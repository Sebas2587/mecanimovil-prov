import React from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { CotizadorPasoMinimal, type CotizadorPasoMinimalProps } from '@/components/minimal/CotizadorPasoMinimal';
import { OndasVozMinimal } from '@/components/minimal/OndasVozMinimal';
import {
  calcularNivelesDesdeAnalyser,
  combinarTextoDictado,
  detectarModoDictadoWeb,
  esChromeONavegadorWkWebViewIos,
  extraerTextoSpeechEvent,
  MENSAJE_DICTADO_NO_SOPORTADO,
  MENSAJE_DICTADO_TECLADO_IOS,
  mensajeErrorMicrofono,
  soportaMedidorVolumenWeb,
  type SpeechRecognitionLike,
} from '@/utils/dictadoVoz';

const mockInterpretarPedido = jest.fn();
const mockTranscribirAudio = jest.fn();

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
    useReducedMotion: () => false,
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

jest.mock('@/hooks/useChatInboxQuery', () => ({
  useChatInboxQuery: () => ({ data: [] }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));

jest.mock('@/utils/haptics', () => ({
  haptics: { ligero: jest.fn(), medio: jest.fn(), exito: jest.fn() },
}));

jest.mock('@/utils/platformAlert', () => ({
  showAlert: jest.fn(),
}));

jest.mock('@/components/minimal/fuente', () => ({
  useFuenteMinimal: () => false,
}));

jest.mock('@/components/forms/ChileAddressField', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/services/cotizacionCanalService', () => ({
  __esModule: true,
  default: {
    interpretarPedido: (...args: unknown[]) => mockInterpretarPedido(...args),
    transcribirAudio: (...args: unknown[]) => mockTranscribirAudio(...args),
  },
}));

const FIAT_BRAVO = {
  patente: 'CJXP98',
  marca: 'FIAT',
  modelo: 'BRAVO SPORT TJET',
  anio: '2010',
  color: '',
  vin: '',
  cilindraje: '1.4',
  motor: '',
  tipoMotor: '',
  desdePatente: true,
};

function makeProps(overrides: Partial<CotizadorPasoMinimalProps> = {}): CotizadorPasoMinimalProps {
  return {
    visible: true,
    onCerrar: jest.fn(),
    vehiculo: FIAT_BRAVO,
    onEditarVehiculo: jest.fn(),
    servicioNombre: '',
    descripcion: '',
    onPedidoChange: jest.fn(),
    clienteNombre: '',
    clienteTelefono: '',
    modalidad: 'taller' as const,
    direccionServicio: '',
    onDatosClienteChange: jest.fn(),
    onSeleccionarContacto: jest.fn(),
    cotizacion: null,
    faseIa: 'idle' as const,
    progresoIa: null,
    errorIa: null,
    ocupado: false,
    enviando: false,
    puedeEnviar: false,
    puedeEnviarFirme: false,
    puedeGuardar: false,
    onGenerarIa: jest.fn(),
    onCrearBorrador: jest.fn(),
    onCancelarBusqueda: jest.fn(),
    onCotizacionChange: jest.fn(),
    onPedirEnviar: jest.fn(),
    onCompartirLink: jest.fn(),
    onDescartarBorrador: jest.fn(),
    ...overrides,
  } as CotizadorPasoMinimalProps;
}

class MockSpeechRecognition implements SpeechRecognitionLike {
  static instances: MockSpeechRecognition[] = [];
  lang = '';
  interimResults = false;
  continuous = false;
  onstart: (() => void) | null = null;
  onaudiostart: (() => void) | null = null;
  onresult: ((event: { results: ArrayLike<{ isFinal?: boolean; 0?: { transcript?: string } }> }) => void) | null = null;
  onerror: ((event?: { error?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = jest.fn();
  stop = jest.fn(() => {
    this.onend?.();
  });
  abort = jest.fn();

  constructor() {
    MockSpeechRecognition.instances.push(this);
  }
}

describe('Dictado en tiempo real (0 costo, parciales, ondas reales y caída a teclado iOS)', () => {
  const origOs = Platform.OS;
  const origWindow = global.window;
  const origNavigator = global.navigator;
  const origDocument = global.document;

  const trackStop = jest.fn();
  const ctxClose = jest.fn().mockResolvedValue(undefined);
  const getUserMediaMock = jest.fn();
  let docListeners: Record<string, Set<() => void>> = {};
  let winListeners: Record<string, Set<() => void>> = {};

  function setupBrowser(opts: {
    ua: string;
    hasSpeech?: boolean;
    hasAudio?: boolean;
  }) {
    MockSpeechRecognition.instances = [];
    trackStop.mockReset();
    ctxClose.mockClear();
    getUserMediaMock.mockReset();
    docListeners = {};
    winListeners = {};

    getUserMediaMock.mockResolvedValue({
      getTracks: () => [{ stop: trackStop }],
    });

    Platform.OS = 'web';

    const win: Record<string, unknown> = {
      addEventListener: (ev: string, fn: () => void) => {
        if (!winListeners[ev]) winListeners[ev] = new Set();
        winListeners[ev].add(fn);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        winListeners[ev]?.delete(fn);
      },
    };
    if (opts.hasSpeech !== false) {
      win.SpeechRecognition = MockSpeechRecognition;
      win.webkitSpeechRecognition = MockSpeechRecognition;
    }
    if (opts.hasAudio !== false) {
      win.AudioContext = class MockAudioContext {
        state = 'running';
        resume = jest.fn().mockResolvedValue(undefined);
        close = ctxClose;
        createMediaStreamSource = () => ({ connect: jest.fn(), disconnect: jest.fn() });
        createAnalyser = () => ({
          fftSize: 256,
          frequencyBinCount: 128,
          smoothingTimeConstant: 0.65,
          disconnect: jest.fn(),
          getByteTimeDomainData: (arr: Uint8Array) => arr.fill(128),
          getByteFrequencyData: (arr: Uint8Array) => arr.fill(0),
        });
      };
    }

    (global as unknown as Record<string, unknown>).window = win;
    (global as unknown as Record<string, unknown>).navigator = {
      userAgent: opts.ua,
      mediaDevices: opts.hasAudio !== false ? { getUserMedia: getUserMediaMock } : undefined,
    };
    (global as unknown as Record<string, unknown>).document = {
      hidden: false,
      addEventListener: (ev: string, fn: () => void) => {
        if (!docListeners[ev]) docListeners[ev] = new Set();
        docListeners[ev].add(fn);
      },
      removeEventListener: (ev: string, fn: () => void) => {
        docListeners[ev]?.delete(fn);
      },
    };
  }

  beforeEach(() => {
    mockInterpretarPedido.mockReset();
    mockTranscribirAudio.mockReset();
    mockInterpretarPedido.mockResolvedValue({
      servicio_interpretado: 'Cambio de embrague',
      mano_obra_prevista: ['Cambio de embrague'],
      repuestos_a_buscar: ['Kit de embrague'],
      sugerencias_posibles: [],
      dudas_iniciales: [],
      vehiculo_resumen: 'FIAT BRAVO 2010',
    });
  });

  afterEach(() => {
    cleanup();
    jest.useRealTimers();
    Platform.OS = origOs;
    (global as unknown as Record<string, unknown>).window = origWindow;
    (global as unknown as Record<string, unknown>).navigator = origNavigator;
    (global as unknown as Record<string, unknown>).document = origDocument;
  });

  it('utilidades: combina texto previo + confirmado + parcial sin duplicar espacios', () => {
    expect(combinarTextoDictado('Fiat Bravo', 'cambio de', 'embrague')).toBe('Fiat Bravo cambio de embrague');
    expect(combinarTextoDictado('', '', 'pastillas')).toBe('pastillas');
    const extracted = extraerTextoSpeechEvent({
      results: [
        { isFinal: true, 0: { transcript: 'Cambio de' } },
        { isFinal: false, 0: { transcript: 'pastillas delanteras' } },
      ],
    });
    expect(extracted).toEqual({ final: 'Cambio de', parcial: 'pastillas delanteras' });
  });

  it('detección por navegador: Chrome iPhone -> teclado_ios, Safari iPhone -> speech sin medidor paralelo, Android/Desktop -> speech + medidor', () => {
    setupBrowser({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) CriOS/131.0' });
    expect(esChromeONavegadorWkWebViewIos()).toBe(true);
    expect(detectarModoDictadoWeb()).toBe('teclado_ios');
    expect(soportaMedidorVolumenWeb()).toBe(false);

    setupBrowser({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
    });
    expect(esChromeONavegadorWkWebViewIos()).toBe(false);
    expect(detectarModoDictadoWeb()).toBe('speech');
    expect(soportaMedidorVolumenWeb()).toBe(false);

    setupBrowser({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0' });
    expect(detectarModoDictadoWeb()).toBe('speech');
    expect(soportaMedidorVolumenWeb()).toBe(true);

    setupBrowser({ ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0', hasSpeech: false });
    expect(detectarModoDictadoWeb()).toBe('none');
  });

  it('niveles de volumen reales: silencio -> ceros (barras 4px), habla -> niveles positivos, y reduced-motion / sin-nivel respetados', async () => {
    const silencio = calcularNivelesDesdeAnalyser({
      fftSize: 256,
      frequencyBinCount: 128,
      getByteTimeDomainData: (arr) => arr.fill(128),
      getByteFrequencyData: (arr) => arr.fill(0),
    });
    expect(silencio.every((n) => n === 0)).toBe(true);

    const habla = calcularNivelesDesdeAnalyser({
      fftSize: 256,
      frequencyBinCount: 128,
      getByteTimeDomainData: (arr) => {
        for (let i = 0; i < arr.length; i += 1) arr[i] = i % 2 === 0 ? 185 : 70;
      },
      getByteFrequencyData: (arr) => arr.fill(140),
    });
    expect(habla.some((n) => n > 0.3)).toBe(true);

    const uiSilencio = await render(<OndasVozMinimal niveles={silencio} />);
    const barraSilencio = uiSilencio.getByTestId('cotizador-minimal-onda-barra-3');
    expect(barraSilencio.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ height: 4 })]),
    );

    const uiHabla = await render(<OndasVozMinimal niveles={habla} />);
    const barraHabla = uiHabla.getByTestId('cotizador-minimal-onda-barra-3');
    const styleHabla = barraHabla.props.style.find((s: Record<string, unknown>) => s && 'height' in s);
    expect(styleHabla.height).toBeGreaterThan(10);

    const uiReducir = await render(<OndasVozMinimal niveles={habla} reducir />);
    expect(uiReducir.getByTestId('cotizador-minimal-ondas-reducidas')).toBeTruthy();

    const uiSinNivel = await render(<OndasVozMinimal niveles={null} />);
    expect(uiSinNivel.getByTestId('cotizador-minimal-ondas-sin-nivel')).toBeTruthy();
  });

  it('Android/Desktop: parciales y finales en vivo, conserva texto previo, libera micrófono al detener y no llama a transcribirAudio', async () => {
    setupBrowser({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0' });
    const ui = await render(<CotizadorPasoMinimal {...makeProps({ servicioNombre: 'Revisión:' })} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    expect(MockSpeechRecognition.instances).toHaveLength(1);
    const rec = MockSpeechRecognition.instances[0];
    expect(rec.interimResults).toBe(true);
    expect(rec.continuous).toBe(true);
    expect(ui.getByTestId('cotizador-minimal-ondas-voz')).toBeTruthy();

    // Resultado parcial en vivo
    await act(async () => {
      rec.onresult?.({
        results: [{ isFinal: false, 0: { transcript: 'cambio de pastillas' } }],
      });
    });
    expect(ui.getByTestId('cotizador-minimal-pedido-input').props.value).toBe('Revisión: cambio de pastillas');

    // Resultado final reemplaza el parcial
    await act(async () => {
      rec.onresult?.({
        results: [{ isFinal: true, 0: { transcript: 'cambio de pastillas delanteras' } }],
      });
    });
    expect(ui.getByTestId('cotizador-minimal-pedido-input').props.value).toBe('Revisión: cambio de pastillas delanteras');

    // Al detener, el texto queda ahí sin espera y se liberan micrófono y AudioContext
    await waitFor(() => expect(getUserMediaMock).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    expect(rec.stop).toHaveBeenCalled();
    expect(trackStop).toHaveBeenCalled();
    expect(ctxClose).toHaveBeenCalled();
    expect(ui.queryByTestId('cotizador-minimal-escuchando')).toBeNull();
    expect(ui.getByTestId('cotizador-minimal-pedido-input').props.value).toBe('Revisión: cambio de pastillas delanteras');
    expect(mockTranscribirAudio).not.toHaveBeenCalled();
  });

  it('«Esto voy a cotizar» no dispara una llamada por cada palabra parcial y actualiza al detener', async () => {
    jest.useFakeTimers();
    setupBrowser({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0' });
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    const rec = MockSpeechRecognition.instances[0];

    await act(async () => {
      rec.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'Cambio' } }] });
      jest.advanceTimersByTime(400);
      rec.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'Cambio de' } }] });
      jest.advanceTimersByTime(400);
      rec.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'Cambio de embrague' } }] });
      jest.advanceTimersByTime(400);
    });
    expect(mockInterpretarPedido).not.toHaveBeenCalled();

    // Al detener, se actualiza enseguida (debounce normal 350ms)
    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(mockInterpretarPedido).toHaveBeenCalledTimes(1);
  });

  it('Chrome en iPhone (CriOS): pasa directo al dictado gratuito del teclado sin quedar en Escuchando', async () => {
    setupBrowser({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) CriOS/131.0' });
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    expect(MockSpeechRecognition.instances).toHaveLength(0);
    expect(ui.queryByTestId('cotizador-minimal-escuchando')).toBeNull();
    expect(ui.getByTestId('cotizador-minimal-dictado-teclado')).toBeTruthy();
    expect(ui.getByText(MENSAJE_DICTADO_TECLADO_IOS)).toBeTruthy();
    expect(mockTranscribirAudio).not.toHaveBeenCalled();
  });

  it('Safari en iPhone / PWA: no abre getUserMedia (sin ondas falsas) y cae rápido al teclado si falla en ejecución o no responde', async () => {
    jest.useFakeTimers();
    setupBrowser({
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
    });
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    expect(getUserMediaMock).not.toHaveBeenCalled();
    expect(ui.getByTestId('cotizador-minimal-ondas-sin-nivel')).toBeTruthy();

    // Si WebKit nunca dispara onstart/onresult, el watchdog cae al teclado iOS en 2.5s
    await act(async () => {
      jest.advanceTimersByTime(2600);
    });
    expect(ui.queryByTestId('cotizador-minimal-escuchando')).toBeNull();
    expect(ui.getByTestId('cotizador-minimal-dictado-teclado')).toBeTruthy();

    // También cae al teclado si dispara service-not-allowed
    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    const rec2 = MockSpeechRecognition.instances[1];
    await act(async () => {
      rec2.onerror?.({ error: 'service-not-allowed' });
    });
    expect(ui.queryByTestId('cotizador-minimal-escuchando')).toBeNull();
    expect(ui.getByTestId('cotizador-minimal-dictado-teclado')).toBeTruthy();
  });

  it('errores claros: permiso denegado, corte de conexión (conserva texto) y falta de soporte', async () => {
    setupBrowser({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0' });
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    const rec = MockSpeechRecognition.instances[0];
    await act(async () => {
      rec.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'Cambio de embrague' } }] });
      rec.onerror?.({ error: 'network' });
    });
    expect(ui.getByTestId('cotizador-minimal-pedido-input').props.value).toBe('Cambio de embrague');
    expect(ui.getByText(mensajeErrorMicrofono({ error: 'network' }))).toBeTruthy();

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    const rec2 = MockSpeechRecognition.instances[1];
    await act(async () => {
      rec2.onerror?.({ error: 'not-allowed' });
    });
    // v7: permiso de micrófono negado muestra el permiso en contexto con alternativa escrita.
    expect(ui.getByTestId('cotizador-minimal-permiso-microfono')).toBeTruthy();
    expect(ui.getByText('Escribir en su lugar')).toBeTruthy();

    setupBrowser({ ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Firefox/131.0', hasSpeech: false });
    const ui2 = await render(<CotizadorPasoMinimal {...makeProps()} />);
    await fireEvent.press(ui2.getByTestId('cotizador-minimal-dictar'));
    expect(ui2.getByText(MENSAJE_DICTADO_NO_SOPORTADO)).toBeTruthy();
  });

  it('libera el micrófono al pasar a segundo plano (visibilitychange) y al desmontar', async () => {
    setupBrowser({ ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0' });
    const ui = await render(<CotizadorPasoMinimal {...makeProps()} />);

    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    await waitFor(() => expect(getUserMediaMock).toHaveBeenCalledTimes(1));
    const rec = MockSpeechRecognition.instances[0];

    // Simular pestaña en segundo plano
    await act(async () => {
      (global.document as unknown as { hidden: boolean }).hidden = true;
      docListeners.visibilitychange?.forEach((fn) => fn());
    });
    expect(rec.stop).toHaveBeenCalled();
    expect(trackStop).toHaveBeenCalled();
    expect(ui.queryByTestId('cotizador-minimal-escuchando')).toBeNull();

    // Reiniciar y desmontar
    trackStop.mockClear();
    await fireEvent.press(ui.getByTestId('cotizador-minimal-dictar'));
    await waitFor(() => expect(getUserMediaMock).toHaveBeenCalledTimes(2));
    ui.unmount();
    await waitFor(() => expect(trackStop).toHaveBeenCalled());
  });
});
