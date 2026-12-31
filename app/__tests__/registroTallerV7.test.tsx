import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import RegistroTallerV7 from '@/app/registro-taller';

const mockSolicitar = jest.fn(async (_e: string) => ({ cuenta_existente: false }));
jest.mock('@/services/registroPreciosV7Service', () => ({
  ...jest.requireActual('@/services/registroPreciosV7Service'),
  registroV7: {
    solicitarCodigo: (e: string) => mockSolicitar(e),
    verificarCodigo: jest.fn(),
    obtener: jest.fn(),
    guardar: jest.fn(),
    completar: jest.fn(),
  },
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ applyDirectSession: jest.fn() }) }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false } }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

describe('Registro del taller v7', () => {
  it('paso 1 envía el código y pasa a revisar el correo', async () => {
    const ui = await render(<RegistroTallerV7 />);
    expect(ui.getByText('Paso 1 de 4')).toBeTruthy();
    await fireEvent.changeText(ui.getByTestId('registro-v7-email'), 'sebastian@example.com');
    await fireEvent.press(ui.getByTestId('registro-v7-enviar-codigo'));
    await waitFor(() => expect(ui.getByText('Revisa tu correo')).toBeTruthy());
    expect(mockSolicitar).toHaveBeenCalledWith('sebastian@example.com');
  });
});
