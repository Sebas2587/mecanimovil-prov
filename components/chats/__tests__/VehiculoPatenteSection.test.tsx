import React, { useState } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  VehiculoPatenteSection,
  VEHICULO_PATENTE_VACIO,
  type VehiculoPatenteState,
} from '@/components/chats/VehiculoPatenteSection';
import { PatentePasoMinimal } from '@/components/minimal/PatentePasoMinimal';

const mockConsultarPatente = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    Easing: { out: (v: unknown) => v, cubic: (v: number) => v },
    interpolate: (v: number) => v,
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
  };
});

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: () => (props: Record<string, unknown>) => React.createElement(View, props),
    },
  );
});

jest.mock('@/services/vehiculoService', () => ({
  compactarPatente: (raw: string) => (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
  patenteHistorialValida: (raw: string) => {
    const c = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return c.length >= 5 && c.length <= 8;
  },
  rutaHistorialPatente: (p: string) => `/historial-patente?patente=${p}`,
  consultarPatente: (...args: unknown[]) => mockConsultarPatente(...args),
}));

jest.mock('@/components/chats/VehiculoPatenteAcciones', () => ({
  VehiculoPatenteAcciones: () => null,
}));

jest.mock('@/components/minimal/fuente', () => ({
  useFuenteMinimal: () => false,
}));

function WrapperSection() {
  const [value, setValue] = useState<VehiculoPatenteState>(VEHICULO_PATENTE_VACIO);
  const [buscando, setBuscando] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  return (
    <VehiculoPatenteSection
      value={value}
      onChange={setValue}
      buscandoPatente={buscando}
      onBuscandoPatenteChange={setBuscando}
      patenteHint={hint}
      onPatenteHintChange={setHint}
      stripNonAlphanumeric
    />
  );
}

function WrapperMinimal({ onContinuar = jest.fn() }: { onContinuar?: () => void }) {
  const [value, setValue] = useState<VehiculoPatenteState>(VEHICULO_PATENTE_VACIO);
  return (
    <PatentePasoMinimal
      value={value}
      onChange={setValue}
      onCerrar={jest.fn()}
      onContinuar={onContinuar}
    />
  );
}

describe('Consulta de patente sin duplicar', () => {
  beforeEach(() => {
    mockConsultarPatente.mockReset();
  });

  it('VehiculoPatenteSection consulta una sola vez al completar 6 caracteres y salir del campo', async () => {
    mockConsultarPatente.mockResolvedValueOnce({
      patente: 'JKRT42',
      marca_nombre: 'Toyota',
      modelo_nombre: 'Yaris',
      year: 2019,
    });

    const { getByPlaceholderText } = await render(<WrapperSection />);
    const input = getByPlaceholderText('ABCD12');
    await fireEvent.changeText(input, 'JKRT42');
    await fireEvent(input, 'blur');

    await waitFor(() => {
      expect(mockConsultarPatente).toHaveBeenCalledTimes(1);
    });
    expect(mockConsultarPatente).toHaveBeenCalledWith('JKRT42');
  });

  it('VehiculoPatenteSection muestra error y permite reintentar', async () => {
    mockConsultarPatente
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({
        patente: 'JKRT42',
        marca_nombre: 'Toyota',
        modelo_nombre: 'Yaris',
        year: 2019,
      });

    const { getByPlaceholderText, findByTestId, findByText } = await render(<WrapperSection />);
    await fireEvent.changeText(getByPlaceholderText('ABCD12'), 'JKRT42');

    const btn = await findByTestId('vehiculo-patente-reintentar');
    await fireEvent.press(btn);

    expect(await findByText('Toyota')).toBeTruthy();
    expect(mockConsultarPatente).toHaveBeenCalledTimes(2);
  });

  it('PatentePasoMinimal consulta una vez y muestra solo los campos entregados por la API', async () => {
    mockConsultarPatente.mockResolvedValueOnce({
      patente: 'JKRT42',
      marca_nombre: 'Toyota',
      modelo_nombre: 'Yaris',
      year: 2019,
      cilindraje: '1.5 L',
      motor: null,
      tipo_motor: null,
      vin: null,
    });

    const onContinuar = jest.fn();
    const { getByTestId, findByTestId, queryByText } = await render(
      <WrapperMinimal onContinuar={onContinuar} />,
    );
    const input = getByTestId('patente-minimal-input');
    await fireEvent.changeText(input, 'jkrt42');
    await fireEvent(input, 'blur');

    expect(await findByTestId('patente-minimal-ficha')).toBeTruthy();
    expect(mockConsultarPatente).toHaveBeenCalledTimes(1);
    expect(queryByText('Toyota')).toBeTruthy();
    expect(queryByText('1.5 L')).toBeTruthy();
    expect(queryByText('VIN')).toBeNull();
    expect(queryByText('Motor')).toBeNull();

    await fireEvent.press(getByTestId('patente-minimal-continuar'));
    expect(onContinuar).toHaveBeenCalledTimes(1);
  });

  it('PatentePasoMinimal muestra error con Reintentar y Completar a mano', async () => {
    mockConsultarPatente.mockRejectedValueOnce({ response: { status: 404 } });

    const { getByTestId, findByTestId } = await render(<WrapperMinimal />);
    await fireEvent.changeText(getByTestId('patente-minimal-input'), 'ZZZZ99');

    expect(await findByTestId('patente-minimal-error')).toBeTruthy();
    expect(getByTestId('patente-minimal-reintentar')).toBeTruthy();

    await fireEvent.press(getByTestId('patente-minimal-manual'));
    expect(await findByTestId('patente-minimal-marca')).toBeTruthy();
  });

  it('PatentePasoMinimal busca una patente de 5 caracteres con enviar y descarta respuestas tardías', async () => {
    let resolverPrimera: (v: unknown) => void = () => {};
    let resolverSegunda: (v: unknown) => void = () => {};
    mockConsultarPatente
      .mockImplementationOnce(() => new Promise((resolve) => { resolverPrimera = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolverSegunda = resolve; }));

    const ui = await render(<WrapperMinimal />);
    const input = ui.getByTestId('patente-minimal-input');
    await fireEvent.changeText(input, 'AB123');
    expect(mockConsultarPatente).not.toHaveBeenCalled();
    await fireEvent(input, 'submitEditing');
    expect(mockConsultarPatente).toHaveBeenCalledWith('AB123');

    await fireEvent.changeText(input, 'CD4567');
    await act(async () => {
      resolverSegunda({ patente: 'CD4567', marca_nombre: 'Mazda', modelo_nombre: 'CX-5' });
    });
    expect(await ui.findByTestId('patente-minimal-ficha')).toBeTruthy();
    await act(async () => {
      resolverPrimera({ patente: 'AB123', marca_nombre: 'Toyota', modelo_nombre: 'Yaris' });
    });
    expect(ui.queryByText('Toyota')).toBeNull();
    expect(ui.queryByText('Mazda')).toBeTruthy();
    expect(ui.getByTestId('patente-minimal-input').props.value).toBe('CD45 67');

    await fireEvent.changeText(input, 'AB123');
    await fireEvent(input, 'submitEditing');
    expect(await ui.findByText('Toyota')).toBeTruthy();
    expect(mockConsultarPatente).toHaveBeenCalledTimes(2);
  });
});
