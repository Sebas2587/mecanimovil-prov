import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FilaDeslizable } from '../FilaDeslizable';

const mockCerrar: string[] = [];

jest.mock('react-native-reanimated', () => ({ useReducedMotion: () => false }));
jest.mock('@/utils/haptics', () => ({ haptics: { medio: jest.fn() } }));
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const ReactLib = require('react');
  const { Pressable, Text: Texto } = require('react-native');
  return {
    __esModule: true,
    // Recrea el objeto de métodos en cada render, como la librería al cambiar de estado.
    default: ReactLib.forwardRef((props: any, ref: any) => {
      const nombre = props.children.props.children;
      ReactLib.useImperativeHandle(ref, () => ({ close: () => mockCerrar.push(nombre) }));
      return ReactLib.createElement(
        Pressable,
        { onPress: props.onSwipeableWillOpen, accessibilityLabel: `abrir ${nombre}` },
        ReactLib.createElement(Texto, null, nombre),
      );
    }),
  };
});

const fila = (nombre: string) => (
  <FilaDeslizable anchoAcciones={176} acciones={() => null}>
    <Text>{nombre}</Text>
  </FilaDeslizable>
);

describe('FilaDeslizable', () => {
  it('cierra la otra fila abierta y nunca a sí misma', async () => {
    const vista = await render(<>{fila('uno')}{fila('dos')}</>);
    await fireEvent.press(screen.getByLabelText('abrir uno'));
    await vista.rerender(<>{fila('uno')}{fila('dos')}</>);
    await fireEvent.press(screen.getByLabelText('abrir uno'));
    expect(mockCerrar).toEqual([]);
    await fireEvent.press(screen.getByLabelText('abrir dos'));
    expect(mockCerrar).toEqual(['uno']);
  });
});
