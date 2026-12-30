import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { LoginCanvaFlow } from '@/components/auth/login/LoginCanvaFlow';
import type { PermisosSupervisor } from '@/services/equipoTallerService';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

jest.mock('@/components/minimal/fuente', () => ({
  useFuenteMinimal: () => false,
}));

jest.mock('@/components/auth/GoogleLogoMark', () => ({
  GoogleLogoMark: () => null,
}));

const baseProps = {
  step: 'email' as const,
  emailMode: 'code' as const,
  connectedAccounts: [],
  googleLoading: false,
  emailLoading: false,
  codeLoading: false,
  email: 'sebastian@example.com',
  password: '',
  otpCode: '',
  resendCooldown: 0,
  onEmailChange: jest.fn(),
  onPasswordChange: jest.fn(),
  onOtpCodeChange: jest.fn(),
  onEmailModeChange: jest.fn(),
  onAccountTap: jest.fn(),
  onUseAnotherGoogle: jest.fn(),
  onGoMethods: jest.fn(),
  onGoAccounts: jest.fn(),
  onGoEmail: jest.fn(),
  onClearGoogleAccounts: jest.fn(),
  onEmailLogin: jest.fn(),
  onRequestEmailCode: jest.fn(),
  onVerifyEmailCode: jest.fn(),
  onResendEmailCode: jest.fn(),
  onGoRegister: jest.fn(),
  acceptTerms: true,
  onToggleAcceptTerms: jest.fn(),
};

describe('Acceso por código y permisos nuevos', () => {
  it('ofrece elegir entre Código al correo y Contraseña en el paso de correo', async () => {
    const onEmailModeChange = jest.fn();
    const onRequestEmailCode = jest.fn();
    const { getByText } = await render(
      <LoginCanvaFlow
        {...baseProps}
        onEmailModeChange={onEmailModeChange}
        onRequestEmailCode={onRequestEmailCode}
      />,
    );

    expect(getByText('Entra con tu correo')).toBeTruthy();
    expect(getByText('Enviar código')).toBeTruthy();
    await fireEvent.press(getByText('Enviar código'));
    expect(onRequestEmailCode).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByText('Contraseña'));
    expect(onEmailModeChange).toHaveBeenCalledWith('password');
  });

  it('muestra la pantalla de código de 6 dígitos con cuenta regresiva y reenvío', async () => {
    const onVerifyEmailCode = jest.fn();
    const onResendEmailCode = jest.fn();
    const { getByText, rerender } = await render(
      <LoginCanvaFlow
        {...baseProps}
        step="code"
        otpCode="482716"
        resendCooldown={45}
        onVerifyEmailCode={onVerifyEmailCode}
        onResendEmailCode={onResendEmailCode}
      />,
    );

    expect(getByText('Revisa tu correo')).toBeTruthy();
    expect(getByText('sebastian@example.com')).toBeTruthy();
    expect(getByText('¿No llegó? Reenviar en 45s')).toBeTruthy();

    await fireEvent.press(getByText('Entrar'));
    expect(onVerifyEmailCode).toHaveBeenCalledTimes(1);

    await rerender(
      <LoginCanvaFlow
        {...baseProps}
        step="code"
        otpCode="482716"
        resendCooldown={0}
        onVerifyEmailCode={onVerifyEmailCode}
        onResendEmailCode={onResendEmailCode}
      />,
    );
    await fireEvent.press(getByText('Reenviar código'));
    expect(onResendEmailCode).toHaveBeenCalledTimes(1);
  });

  it('incluye cotizaciones y cobros en PermisosSupervisor', () => {
    const p: PermisosSupervisor = {
      servicios: true,
      mecanicos: true,
      horarios: true,
      agenda: true,
      zonas_cobertura: true,
      finanzas: true,
      cotizaciones: true,
      cobros: false,
    };
    expect(p.cotizaciones).toBe(true);
    expect(p.cobros).toBe(false);
  });
});
