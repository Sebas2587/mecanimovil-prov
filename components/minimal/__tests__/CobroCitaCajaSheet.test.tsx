import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CobroCitaCajaSheet, useCobroCitaCaja } from '@/components/minimal/CobroCitaCajaSheet';
import { fechaSantiago, falloDesdeRespuesta, guardarIntentoIncierto } from '@/utils/cajaTaller';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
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
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));

const mockRegistrar = jest.fn();
const mockConsultar = jest.fn();
jest.mock('@/services/cajaTallerService', () => ({
  registrarCobro: (...args: unknown[]) => mockRegistrar(...args),
  consultarCaja: (...args: unknown[]) => mockConsultar(...args),
}));

let mockMecanico = false;
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    esMecanicoEquipo: mockMecanico,
    puede: () => false,
    usuario: { id: 1 },
    estadoProveedor: { proveedor_id: 1 },
  }),
}));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const dueno = { usuarioId: '1', tallerId: '1' };

let saldo: number | null = 80900;
const onCerrar = jest.fn();
const onRegistrado = jest.fn();

function Prueba() {
  const cobro = useCobroCitaCaja(321, true);
  return (
    <CobroCitaCajaSheet
      visible
      citaId={321}
      cobro={cobro}
      vehiculo="Nissan Versa"
      patente="KLMN55"
      folio="321"
      onCerrar={onCerrar}
      onRegistrado={onRegistrado}
    />
  );
}

async function abrir() {
  const v = await render(
    <SafeAreaProvider initialMetrics={metricas}>
      <Prueba />
    </SafeAreaProvider>,
  );
  if (!mockMecanico) {
    await waitFor(() => {
      expect(mockConsultar.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(v.getByTestId('orden-minimal-cobro-monto').props.value).toBe(saldo ? '$80.900' : '');
      if (saldo) expect(v.getByTestId('orden-minimal-confirmar-cobro')).toBeEnabled();
    });
  }
  return v;
}

const cuerpo = (monto: number, parcial = false, sobrepago = false) => ({
  ancla_tipo: 'cita',
  ancla_id: '321',
  tipo: 'entrada',
  componente: 'total',
  monto_clp: monto,
  fecha_efectiva: fechaSantiago(),
  movimiento_origen_id: null,
  motivo: (parcial ? 'Abono' : 'Cobro') + ' orden N.º 321',
  confirmar_sobrepago: sobrepago,
});

beforeEach(() => {
  mockMecanico = false;
  saldo = 80900;
  guardarIntentoIncierto(dueno, null);
  onCerrar.mockReset();
  onRegistrado.mockReset();
  mockRegistrar.mockReset();
  mockRegistrar.mockResolvedValue({ id: 'mov-2', ancla_tipo: 'cita', ancla_id: '321' });
  mockConsultar.mockReset();
  mockConsultar.mockImplementation(async () => ({
    casos: {
      results: [{
        ancla_tipo: 'cita',
        ancla_id: '321',
        saldo_clp: saldo,
        saldo_conocido: saldo != null,
        estado_pago: 'parcial',
        neto_acumulado_clp: 50000,
      }],
    },
    movimientos: {
      results: [{
        id: 'm1',
        ancla_tipo: 'cita',
        ancla_id: '321',
        tipo: 'entrada',
        monto_clp: 50000,
        contabiliza_clp: true,
        fecha_local: '2026-12-28',
        fecha_efectiva: '2026-12-28',
        motivo: 'Anticipo',
      }],
    },
  }));
});

describe('CobroCitaCajaSheet', () => {
  it('cobra el saldo completo con una sola confirmación', async () => {
    const v = await abrir();
    expect(v.getByTestId('orden-minimal-cobro-contexto')).toHaveTextContent('Nissan Versa · KLMN55 · Abonado $50.000');
    expect(v.getByTestId('orden-minimal-confirmar-cobro')).toHaveTextContent('Confirmar cobro $80.900');
    expect(v.queryByText(/Anticipo/)).toBeNull();
    await fireEvent.press(v.getByTestId('orden-minimal-cobro-abonos'));
    expect(v.getByText('28 dic · Anticipo')).toBeTruthy();

    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    await waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1));
    expect(mockRegistrar).toHaveBeenCalledTimes(1);
    expect(mockRegistrar.mock.calls[0][0]).toEqual(cuerpo(80900));
    expect(mockRegistrar.mock.calls[0][1]).toEqual(expect.any(String));
    expect(mockRegistrar.mock.calls[0][1]).not.toBe('');
    expect(onRegistrado).toHaveBeenCalledTimes(1);
  });

  it('registra un abono parcial con formato de pesos', async () => {
    const v = await abrir();
    await fireEvent.changeText(v.getByTestId('orden-minimal-cobro-monto'), '30000');
    expect(v.getByTestId('orden-minimal-cobro-monto').props.value).toBe('$30.000');
    expect(v.getByTestId('orden-minimal-confirmar-cobro')).toHaveTextContent('Confirmar cobro $30.000');
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    await waitFor(() => expect(onRegistrado).toHaveBeenCalledTimes(1));
    expect(mockRegistrar.mock.calls[0][0]).toEqual(cuerpo(30000, true));
  });

  it('exige confirmación explícita cuando el servidor informa sobrepago', async () => {
    mockRegistrar.mockRejectedValueOnce(falloDesdeRespuesta(409, { code: 'sobrepago', detail: 'El cobro supera lo exigible.' }));
    const v = await abrir();
    await fireEvent.changeText(v.getByTestId('orden-minimal-cobro-monto'), '90000');
    expect(v.queryByTestId('orden-minimal-cobro-sobrepago')).toBeNull();
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    expect(await v.findByTestId('orden-minimal-cobro-sobrepago')).toBeTruthy();
    expect(mockRegistrar.mock.calls[0][0]).toEqual(cuerpo(90000));
    expect(v.getByTestId('orden-minimal-confirmar-cobro')).toBeDisabled();

    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    expect(mockRegistrar).toHaveBeenCalledTimes(1);

    await fireEvent.press(v.getByTestId('orden-minimal-cobro-sobrepago'));
    expect(v.getByTestId('orden-minimal-confirmar-cobro')).toBeEnabled();
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    await waitFor(() => expect(onRegistrado).toHaveBeenCalledTimes(1));
    expect(mockRegistrar).toHaveBeenCalledTimes(2);
    expect(mockRegistrar.mock.calls[1][0]).toEqual(cuerpo(90000, false, true));
    expect(mockRegistrar.mock.calls[1][1]).not.toBe(mockRegistrar.mock.calls[0][1]);
  });

  it('bloquea el doble toque mientras se envía y después de registrar', async () => {
    let resolver: (value: unknown) => void = () => undefined;
    mockRegistrar.mockImplementationOnce(() => new Promise((resolve) => { resolver = resolve; }));
    const v = await abrir();
    const boton = v.getByTestId('orden-minimal-confirmar-cobro');
    await act(async () => {
      await fireEvent.press(boton);
      await fireEvent.press(boton);
    });
    expect(mockRegistrar).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolver({ id: 'mov-2', ancla_tipo: 'cita', ancla_id: '321' });
    });
    await waitFor(() => expect(onRegistrado).toHaveBeenCalledTimes(1));
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    expect(mockRegistrar).toHaveBeenCalledTimes(1);
  });

  it('deja el monto vacío si no se conoce el saldo y no permite cobrar cero', async () => {
    saldo = null;
    const v = await abrir();
    expect(v.getByTestId('orden-minimal-cobro-monto').props.value).toBe('');
    for (const valor of ['', '0', '-50']) {
      await fireEvent.changeText(v.getByTestId('orden-minimal-cobro-monto'), valor);
      expect(v.getByTestId('orden-minimal-confirmar-cobro')).toBeDisabled();
      await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    }
    expect(mockRegistrar).not.toHaveBeenCalled();
    await fireEvent.changeText(v.getByTestId('orden-minimal-cobro-monto'), '1000');
    await waitFor(() => expect(v.getByTestId('orden-minimal-confirmar-cobro')).toBeEnabled());
  });

  it('reintenta un resultado incierto con el mismo cuerpo y la misma clave', async () => {
    mockRegistrar.mockRejectedValueOnce(falloDesdeRespuesta(null, null));
    const v = await abrir();
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    expect(await v.findByTestId('orden-minimal-cobro-error')).toBeTruthy();
    expect(v.getByTestId('orden-minimal-cobro-monto').props.editable).toBe(false);
    await fireEvent.press(v.getByTestId('orden-minimal-confirmar-cobro'));
    await waitFor(() => expect(onRegistrado).toHaveBeenCalledTimes(1));
    expect(mockRegistrar).toHaveBeenCalledTimes(2);
    expect(mockRegistrar.mock.calls[1]).toEqual(mockRegistrar.mock.calls[0]);
  });

  it('no permite cobrar a un mecánico', async () => {
    mockMecanico = true;
    const v = await abrir();
    expect(v.queryByTestId('orden-minimal-confirmar-cobro')).toBeNull();
    expect(v.queryByTestId('orden-minimal-abrir-caja')).toBeNull();
    expect(mockRegistrar).not.toHaveBeenCalled();
  });
});
