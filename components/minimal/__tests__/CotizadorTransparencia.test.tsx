import React from 'react';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => true }));
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { CotizadorPasoMinimal, type CotizadorPasoMinimalProps } from '@/components/minimal/CotizadorPasoMinimal';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import type { CotizacionCanal, RepuestoCotizacion } from '@/services/cotizacionCanalService';
import { mensajeCotizacionParaCliente } from '@/utils/compartirCotizacionCliente';
import { textoRespaldoPrecios } from '@/utils/cotizadorMinimal';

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

const U1 = 'https://tienda-a.example/producto/aceite-5w40-1l';
const U4 = 'https://tienda-a.example/producto/aceite-5w40-4l';

const aceite = {
  id: 'a1', nombre: 'Aceite de motor', cantidad: 2, precio_unitario_clp: 33800,
  origen: 'pedido', estado_sugerencia: 'aceptada', certeza: 'referencial',
  url_producto: U1, tienda_ficha: 'Tienda A', proveedor_nombre: 'Tienda A',
  casa_repuesto_nombre: 'Indra', casa_sugerida: 'Indra',
  precio_tienda_clp: 12000, precio_tienda_verificado: true, precio_por_confirmar: false,
  formato_venta_litros: 1, litros_requeridos: 5, litros_requeridos_origen: 'fuente_web',
  envases: [
    { litros: 1, precio_tienda_clp: 12000, url: U1 },
    { litros: 4, precio_tienda_clp: 40000, url: U4 },
  ],
  margen_aplicado_pct: 30, motivos_por_confirmar: [], comentario: 'Revisar niveles al entregar.',
} as unknown as RepuestoCotizacion;

const filtro = {
  id: 'f1', nombre: 'Filtro de aceite', cantidad: 1, precio_unitario_clp: 14287,
  origen: 'pedido', estado_sugerencia: 'aceptada', certeza: 'referencial',
  url_producto: 'https://tienda-a.example/producto/filtro',
  proveedor_nombre: 'Tienda A', casa_repuesto_nombre: 'Indra', casa_sugerida: 'Indra',
  precio_tienda_clp: 10990, precio_tienda_verificado: true, precio_por_confirmar: false,
  compatibilidad_producto: 'cumple',
  requerimiento_vehiculo: {
    estado: 'con_fuente', origen: 'ficha_producto',
    fuentes: [{ url: 'https://tienda-a.example/producto/filtro', cita: 'Filtro de aceite Fiat Bravo 1.4' }],
  },
} as unknown as RepuestoCotizacion;

function cot(repuestos: RepuestoCotizacion[]): CotizacionCanal {
  return {
    ...cotExplicada,
    servicio_nombre: 'Cambio de aceite',
    mano_obra_clp: 25000,
    mano_obra_lineas: [{ id: 'm1', nombre: 'Cambio de aceite', monto_clp: 25000 }],
    repuestos,
    total_clp: 25000 + repuestos.reduce((n, r) => n + r.cantidad * r.precio_unitario_clp, 0),
    explicacion_cotizacion: undefined,
  } as unknown as CotizacionCanal;
}

async function mostrar(repuestos: RepuestoCotizacion[]) {
  return render(<CotizadorPasoMinimal {...makeProps({
    cotizacion: cot(repuestos), puedeEnviar: true, puedeEnviarFirme: false,
    pendientesPrecio: repuestos.length,
  })} />);
}

describe('Transparencia de tienda, envases y aprobación', () => {
  const abrir = jest.spyOn(Linking, 'openURL');
  beforeEach(() => {
    abrir.mockReset();
    abrir.mockResolvedValue(undefined as never);
  });

  it('muestra la tienda de la ficha enlazada y no la casa especialista sugerida', async () => {
    const ui = await mostrar([aceite, filtro]);
    const texto = JSON.stringify(ui.toJSON());
    expect(texto).toContain('Tienda A');
    expect(texto).not.toContain('Indra');
  });

  it('muestra la casa especialista cuando el producto es de esa tienda', async () => {
    const ui = await mostrar([{
      ...filtro, url_producto: 'https://indra.cl/producto/filtro',
      proveedor_nombre: 'Indra', tienda_ficha: 'Indra',
    } as RepuestoCotizacion]);
    expect(JSON.stringify(ui.toJSON())).toContain('Indra');
  });

  it('sin tienda guardada muestra el dominio del enlace', async () => {
    const ui = await mostrar([{
      ...filtro, proveedor_nombre: '', casa_sugerida: 'Indra',
    } as RepuestoCotizacion]);
    expect(JSON.stringify(ui.toJSON())).toContain('tienda-a.example');
    expect(JSON.stringify(ui.toJSON())).not.toContain('Indra');
  });

  it('cada envase abre su propia ficha y muestra su precio de tienda', async () => {
    const ui = await mostrar([aceite, filtro]);
    const grande = ui.getByTestId('cotizador-minimal-rep-envase-a1-0');
    const chico = ui.getByTestId('cotizador-minimal-rep-envase-a1-1');
    expect(ui.getByText(/1 × 4 L · \$40\.000 en tienda/)).toBeTruthy();
    expect(ui.getByText(/1 × 1 L · \$12\.000 en tienda/)).toBeTruthy();
    await fireEvent.press(grande);
    expect(abrir).toHaveBeenLastCalledWith(U4);
    await fireEvent.press(chico);
    expect(abrir).toHaveBeenLastCalledWith(U1);
    const desglose = JSON.stringify(ui.toJSON());
    expect(desglose).toContain('67.600');
    expect(desglose).not.toContain('33.800');
    expect(desglose).toContain('Filtro de aceite Fiat Bravo 1.4');
  });

  it('envases iguales mantienen un solo enlace y el precio de cada envase', async () => {
    const ui = await mostrar([{
      ...aceite,
      url_producto: U4, precio_tienda_clp: 40000, precio_tienda_unitario_clp: 40000,
      formato_venta_litros: 4, litros_requeridos: 8, cantidad: 2, precio_unitario_clp: 52000,
      envases: [
        { litros: 4, precio_tienda_clp: 40000, url: U4 },
        { litros: 4, precio_tienda_clp: 40000, url: U4 },
      ],
    } as RepuestoCotizacion]);
    await fireEvent.press(ui.getByTestId('cotizador-minimal-rep-link-a1'));
    expect(abrir).toHaveBeenLastCalledWith(U4);
    expect(JSON.stringify(ui.toJSON())).toContain('52.000');
  });

  it('pide aprobación del taller sin decir que el precio verificado está sin verificar', async () => {
    const pendiente = {
      ...filtro, precio_por_confirmar: true, compatibilidad_producto: 'sin_comprobar',
      motivos_por_confirmar: ['Requerimiento del vehículo sin fuente citada.'],
    } as RepuestoCotizacion;
    const aprobada = { ...filtro, id: 'f2', nombre: 'Filtro aprobado', certeza: 'confirmado' } as RepuestoCotizacion;
    const sugerida = { ...filtro, id: 'f3', nombre: 'Filtro sugerido', origen: 'sugerencia', estado_sugerencia: 'pendiente' } as RepuestoCotizacion;
    const ui = await mostrar([aceite, pendiente, aprobada, sugerida]);
    const boton = ui.getByTestId('cotizador-minimal-confirmar-precios');
    expect(ui.getByText('Aprobar para enviar (2)')).toBeTruthy();
    await fireEvent.press(boton);
    expect(ui.getByText(/Precio verificado en la ficha\. Falta la aprobación del taller/)).toBeTruthy();
    const hoja = JSON.stringify(ui.getByTestId('cotizador-minimal-sheet-precios').toJSON?.() ?? ui.toJSON());
    expect(hoja).toContain('Por confirmar: Requerimiento del vehículo sin fuente citada.');
    expect(textoRespaldoPrecios(cot([aceite]), 1)).toBe('1 línea espera la aprobación del taller para enviar');
  });

  it('el mensaje compartido no incluye comentarios internos de las líneas', () => {
    const c = cot([{ ...aceite, comentario: 'Indra (especialista Fiat): consulta disponibilidad y precio.' } as RepuestoCotizacion]);
    const mensaje = mensajeCotizacionParaCliente({
      clienteNombre: 'Ana', servicio: c.servicio_nombre, totalClp: c.total_clp,
      url: 'https://example.com/cotizacion',
    } as Parameters<typeof mensajeCotizacionParaCliente>[0]);
    expect(mensaje).not.toContain('consulta disponibilidad');
    expect(mensaje).not.toContain('Indra');
  });
});
