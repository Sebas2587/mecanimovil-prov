import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { HoyFiltros, HoyTarjeta } from '../piezas';
import { haptics } from '@/utils/haptics';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/design-system/components/BottomSheet', () => ({ BottomSheet: () => null }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    useSharedValue: (value: number) => ({ value }),
    withSpring: (value: number) => value,
  };
});
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, renderRightActions }: any) =>
      ReactLib.createElement(View, null, renderRightActions?.(), children),
  };
});
jest.mock('@/utils/haptics', () => ({
  haptics: { seleccion: jest.fn(), ligero: jest.fn(), medio: jest.fn(), exito: jest.fn() },
}));

const recordar = { tipo: 'recordar', etiqueta: 'Recordar', detalle: '', cotizacion: {} };
const item: any = {
  id: 'c1',
  estado: 'vista',
  badge: 'Vista',
  titulo: 'Pastillas',
  vehiculo: 'Kia',
  cliente: 'Ana',
  principal: recordar,
  secundarias: [],
};

describe('gestos y háptica en 2.1 Hoy', () => {
  it('las acciones deslizadas ejecutan el recordatorio y abren la hoja', async () => {
    const onActuar = jest.fn();
    const onMas = jest.fn();
    await render(<HoyTarjeta item={item} tono="marca" onActuar={onActuar} onMas={onMas} />);
    await fireEvent.press(screen.getAllByLabelText('Recordar: Pastillas')[0]);
    expect(onActuar).toHaveBeenCalledWith(item, recordar);
    await fireEvent.press(screen.getByLabelText('Más opciones: Pastillas'));
    expect(onMas).toHaveBeenCalledWith(item);
    expect(haptics.medio).toHaveBeenCalledTimes(1);
    expect(haptics.ligero).toHaveBeenCalledTimes(1);
  });

  it('vibra solo al cambiar de filtro', async () => {
    const onChange = jest.fn();
    const conteos: any = new Proxy({}, { get: () => 1 });
    await render(<HoyFiltros activo="todas" conteos={conteos} onChange={onChange} />);
    const tabs = screen.getAllByRole('tab');
    await fireEvent.press(tabs[0]);
    expect(haptics.seleccion).not.toHaveBeenCalled();
    await fireEvent.press(tabs[1]);
    expect(haptics.seleccion).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
