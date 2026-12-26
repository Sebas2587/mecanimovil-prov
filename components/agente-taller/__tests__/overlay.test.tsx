import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { AgenteTallerProvider, useAgenteTaller } from '@/context/AgenteTallerContext';

let mockRol = 'mandante';
let mockRuta = '/calendario';
const mockPush = jest.fn();
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: true, rolTaller: mockRol, usuario: { id: 1 } }),
}));
jest.mock('expo-router', () => ({ router: { push: (r: string) => mockPush(r) }, usePathname: () => mockRuta }));
jest.mock('@/components/agente-taller/AgentePanel', () => {
  const { Text: T } = require('react-native');
  return { AgentePanel: ({ onCerrar }: { onCerrar: () => void }) => <T onPress={onCerrar}>panel</T> };
});
jest.mock('@/hooks/useConversacionAgente', () => ({
  useConversacionAgente: () => ({ turnos: [], reiniciar: mockReiniciar }),
}));
const mockReiniciar = jest.fn();
jest.mock('@/utils/haptics', () => ({ haptics: { ligero: jest.fn(), seleccion: jest.fn() } }));

let montajes = 0;
function Pantalla() {
  const { abrir, disponible } = useAgenteTaller();
  React.useEffect(() => {
    montajes += 1;
  }, []);
  return <Text onPress={abrir}>{disponible ? 'abrir agente' : 'sin agente'}</Text>;
}

describe('agente encima de la pantalla', () => {
  beforeEach(() => {
    mockRol = 'mandante';
    mockRuta = '/calendario';
    montajes = 0;
    mockPush.mockClear();
  });

  it('abre y cierra sin navegar ni volver a montar la pantalla', async () => {
    const vista = await render(<AgenteTallerProvider><Pantalla /></AgenteTallerProvider>);
    await fireEvent.press(vista.getByText('abrir agente'));
    expect(vista.getByText('panel')).toBeTruthy();
    await fireEvent.press(vista.getByText('panel'));
    expect(vista.queryByText('panel')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
    expect(montajes).toBe(1);
  });

  it('el mecánico de equipo no lo puede abrir', async () => {
    mockRol = 'mecanico';
    const vista = await render(<AgenteTallerProvider><Pantalla /></AgenteTallerProvider>);
    await act(async () => {
      fireEvent.press(vista.getByText('sin agente'));
    });
    expect(vista.queryByText('panel')).toBeNull();
  });
});
