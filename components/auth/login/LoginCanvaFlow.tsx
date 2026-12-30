import React from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { Check, ChevronLeft, ChevronRight, Mail, UserMinus } from 'lucide-react-native';
import type { ConnectedGoogleAccount } from '@/hooks/auth/useGoogleSignInFlow';
import LegalFooterLinks from '@/components/legal/LegalFooterLinks';
import { GoogleLogoMark } from '@/components/auth/GoogleLogoMark';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_ESTADO, MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { useFuenteMinimal } from '@/components/minimal/fuente';

export type LoginStep = 'accounts' | 'methods' | 'email';

type Props = {
  step: LoginStep;
  connectedAccounts: ConnectedGoogleAccount[];
  googleLoading: boolean;
  emailLoading: boolean;
  email: string;
  password: string;
  emailError?: string;
  passwordError?: string;
  loginError?: string;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onAccountTap: (email: string) => void;
  onUseAnotherGoogle: () => void;
  onGoMethods: () => void;
  onGoAccounts: () => void;
  onGoEmail: () => void;
  onClearGoogleAccounts: () => void;
  onEmailLogin: () => void;
  onGoRegister: (email?: string) => void;
  acceptTerms: boolean;
  onToggleAcceptTerms: () => void;
  termsError?: string;
};

const webCursor = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;
const sinContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  return ((partes[0][0] || '') + (partes.length > 1 ? partes[partes.length - 1][0] || '' : '')).toUpperCase();
}

function Volver({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.volver, webCursor]}
      accessibilityRole="button"
      accessibilityLabel="Volver"
    >
      <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
    </Pressable>
  );
}

function BotonBlanco({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      style={({ pressed }) => [s.botonBlanco, (disabled || loading) && s.apagado, pressed && s.presionado, webCursor]}
    >
      {loading ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : null}
      <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>{label}</TextoMinimal>
    </Pressable>
  );
}

function BotonOscuro({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [s.botonOscuro, disabled && s.apagado, pressed && s.presionado, webCursor]}
    >
      {children}
      <TextoMinimal peso="medio" size={16}>{label}</TextoMinimal>
    </Pressable>
  );
}

function Campo({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secure,
  inter,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  error?: string;
  secure?: boolean;
  inter: boolean;
}) {
  return (
    <View style={s.campo}>
      <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>{label}</TextoMinimal>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={MINIMAL.apagado}
        selectionColor={MINIMAL.tinta}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={secure}
        accessibilityLabel={label}
        style={[s.input, error ? s.inputError : null, inter ? { fontFamily: MINIMAL_FUENTE.regular } : null, sinContorno]}
      />
      {error ? <TextoMinimal size={14} color={MINIMAL_ESTADO.rechazada.texto}>{error}</TextoMinimal> : null}
    </View>
  );
}

function Terminos({
  checked,
  onToggle,
  error,
}: {
  checked: boolean;
  onToggle: () => void;
  error?: string;
}) {
  return (
    <View style={s.terminos}>
      <View style={s.terminosFila}>
        <Pressable
          testID="legal-consent-checkbox"
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityLabel="Acepto los términos de uso y la política de privacidad"
          accessibilityState={{ checked }}
          style={[s.casillaToque, webCursor]}
        >
          <View style={[s.casilla, checked && s.casillaMarcada]}>
            {checked ? <Check size={14} color={MINIMAL.sobreBlanco} strokeWidth={2.4} /> : null}
          </View>
        </Pressable>
        <LegalFooterLinks
          variant="register"
          textStyle={s.terminosTexto}
          linkStyle={s.terminosEnlace}
        />
      </View>
      {!checked ? (
        <TextoMinimal size={14} color={error ? MINIMAL_ESTADO.rechazada.texto : MINIMAL.tintaSuave} testID="legal-consent-hint">
          Marca la casilla para aceptar los términos de uso y la política de privacidad y habilitar el ingreso.
        </TextoMinimal>
      ) : null}
    </View>
  );
}

export function LoginCanvaFlow(props: Props) {
  const inter = useFuenteMinimal();
  const {
    step,
    connectedAccounts,
    googleLoading,
    emailLoading,
    email,
    password,
    emailError,
    passwordError,
    loginError,
    onEmailChange,
    onPasswordChange,
    onAccountTap,
    onUseAnotherGoogle,
    onGoMethods,
    onGoAccounts,
    onGoEmail,
    onClearGoogleAccounts,
    onEmailLogin,
    onGoRegister,
    acceptTerms,
    onToggleAcceptTerms,
    termsError,
  } = props;

  let cuerpo: React.ReactNode = null;

  if (step === 'accounts') {
    cuerpo = (
      <>
        <TextoMinimal size={15} color={MINIMAL.tenue} style={s.kicker}>Cuentas guardadas</TextoMinimal>
        <TextoMinimal peso="semi" size={32} style={s.titulo} accessibilityRole="header">
          ¿Con qué cuenta continuarás?
        </TextoMinimal>
        <TextoMinimal size={16} color={MINIMAL.tenue} style={s.bajada}>
          Elige una cuenta para entrar rápido o usa otra.
        </TextoMinimal>

        <View style={s.lista}>
          {connectedAccounts.map((acc, index) => (
            <Pressable
              key={acc.email}
              onPress={() => onAccountTap(acc.email)}
              disabled={googleLoading || !acceptTerms}
              accessibilityRole="button"
              accessibilityLabel={acc.email}
              style={({ pressed }) => [
                s.fila,
                index < connectedAccounts.length - 1 && s.filaBorde,
                (googleLoading || !acceptTerms) && s.apagado,
                pressed && s.presionado,
                webCursor,
              ]}
            >
              {acc.picture ? (
                <Image source={{ uri: acc.picture }} style={s.avatar} />
              ) : (
                <View style={s.avatar}>
                  <TextoMinimal peso="medio" size={13} color={MINIMAL.secundario}>
                    {iniciales(acc.name || acc.email)}
                  </TextoMinimal>
                </View>
              )}
              <View style={s.filaTexto}>
                {acc.name ? <TextoMinimal peso="medio" size={16} numberOfLines={1}>{acc.name}</TextoMinimal> : null}
                <TextoMinimal size={14} color={MINIMAL.tenue} numberOfLines={1}>{acc.email}</TextoMinimal>
              </View>
              {googleLoading ? (
                <ActivityIndicator size="small" color={MINIMAL.tenue} />
              ) : (
                <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
              )}
            </Pressable>
          ))}
        </View>

        <View style={s.acciones}>
          <BotonBlanco label="Usar otra cuenta" onPress={onGoMethods} disabled={googleLoading} />
        </View>

        <Terminos checked={acceptTerms} onToggle={onToggleAcceptTerms} error={termsError} />

        <Pressable
          onPress={onClearGoogleAccounts}
          disabled={googleLoading}
          style={[s.enlaceFila, webCursor]}
          accessibilityRole="button"
          accessibilityLabel="Quitar las cuentas"
        >
          <UserMinus size={15} color={MINIMAL.tenue} strokeWidth={1.7} />
          <TextoMinimal size={14} color={MINIMAL.tenue}>Quitar las cuentas</TextoMinimal>
        </Pressable>
      </>
    );
  } else if (step === 'methods') {
    cuerpo = (
      <>
        {connectedAccounts.length > 0 ? <Volver onPress={onGoAccounts} /> : null}
        <TextoMinimal size={15} color={MINIMAL.tenue} style={s.kicker}>Portal de proveedores</TextoMinimal>
        <TextoMinimal peso="semi" size={32} style={s.titulo} accessibilityRole="header">
          Inicia sesión o regístrate
        </TextoMinimal>
        <TextoMinimal size={16} color={MINIMAL.tenue} style={s.bajada}>
          Elige cómo quieres acceder a tu cuenta.
        </TextoMinimal>

        <View style={s.lista}>
          <Pressable
            onPress={onUseAnotherGoogle}
            disabled={googleLoading || !acceptTerms}
            accessibilityRole="button"
            accessibilityLabel="Continuar con Google"
            style={({ pressed }) => [
              s.fila,
              s.filaBorde,
              (googleLoading || !acceptTerms) && s.apagado,
              pressed && s.presionado,
              webCursor,
            ]}
          >
            <View style={s.icono}>
              {googleLoading ? <ActivityIndicator size="small" color={MINIMAL.tinta} /> : <GoogleLogoMark size={20} />}
            </View>
            <View style={s.filaTexto}>
              <TextoMinimal peso="medio" size={16}>Continuar con Google</TextoMinimal>
              <TextoMinimal size={14} color={MINIMAL.tenue}>Acceso rápido con tu cuenta Google</TextoMinimal>
            </View>
            <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
          </Pressable>

          <Pressable
            onPress={onGoEmail}
            disabled={!acceptTerms}
            accessibilityRole="button"
            accessibilityLabel="Usar correo electrónico"
            style={({ pressed }) => [s.fila, !acceptTerms && s.apagado, pressed && s.presionado, webCursor]}
          >
            <View style={s.icono}>
              <Mail size={18} color={MINIMAL.tinta} strokeWidth={1.7} />
            </View>
            <View style={s.filaTexto}>
              <TextoMinimal peso="medio" size={16}>Usar correo electrónico</TextoMinimal>
              <TextoMinimal size={14} color={MINIMAL.tenue}>Inicia sesión o crea tu cuenta</TextoMinimal>
            </View>
            <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
          </Pressable>
        </View>

        <Terminos checked={acceptTerms} onToggle={onToggleAcceptTerms} error={termsError} />
      </>
    );
  } else {
    cuerpo = (
      <>
        <Volver onPress={onGoMethods} />
        <TextoMinimal size={15} color={MINIMAL.tenue} style={s.kicker}>Acceso</TextoMinimal>
        <TextoMinimal peso="semi" size={32} style={s.titulo} accessibilityRole="header">Inicia sesión</TextoMinimal>
        <TextoMinimal size={16} color={MINIMAL.tenue} style={s.bajada}>
          Usa tu usuario o correo del taller.
        </TextoMinimal>

        {loginError ? (
          <View style={s.error}>
            <TextoMinimal size={15} color={MINIMAL_ESTADO.rechazada.texto}>{loginError}</TextoMinimal>
          </View>
        ) : null}

        <Campo
          label="Usuario o correo"
          value={email}
          onChangeText={onEmailChange}
          placeholder="usuario o ejemplo@correo.com"
          error={emailError}
          inter={inter}
        />
        <Campo
          label="Contraseña"
          value={password}
          onChangeText={onPasswordChange}
          placeholder="••••••••"
          error={passwordError}
          secure
          inter={inter}
        />

        <View style={s.acciones}>
          <BotonBlanco
            label={emailLoading ? 'Entrando…' : 'Iniciar sesión'}
            onPress={onEmailLogin}
            loading={emailLoading}
            disabled={!acceptTerms}
          />
          <BotonOscuro label="Regístrate aquí" onPress={() => onGoRegister(email)} />
        </View>

        <Terminos checked={acceptTerms} onToggle={onToggleAcceptTerms} error={termsError} />
      </>
    );
  }

  return <FuenteMinimalContext.Provider value={inter}>{cuerpo}</FuenteMinimalContext.Provider>;
}

const s = StyleSheet.create({
  kicker: { marginBottom: 10 },
  titulo: { lineHeight: 38, letterSpacing: -0.6 },
  bajada: { marginTop: 10, lineHeight: 23, marginBottom: 28 },
  volver: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MINIMAL.tarjeta,
    marginBottom: 18,
    marginLeft: -6,
  },
  lista: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    overflow: 'hidden',
  },
  fila: {
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  filaBorde: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MINIMAL.borde,
  },
  filaTexto: { flex: 1, minWidth: 0, gap: 2 },
  icono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MINIMAL.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MINIMAL.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campo: { gap: 8, marginBottom: 16 },
  input: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: MINIMAL.tinta,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
  },
  inputError: { borderColor: MINIMAL_ESTADO.rechazada.texto },
  acciones: { gap: 12, marginTop: 8, marginBottom: 22 },
  botonBlanco: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
  },
  botonOscuro: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
  },
  error: {
    backgroundColor: MINIMAL_ESTADO.rechazada.fondo,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  terminos: { gap: 8, marginTop: 8 },
  terminosFila: { flexDirection: 'row', alignItems: 'flex-start' },
  casillaToque: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -10,
    marginTop: -10,
  },
  casilla: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  casillaMarcada: { backgroundColor: MINIMAL.blanco, borderColor: MINIMAL.blanco },
  terminosTexto: { flex: 1, color: MINIMAL.tenue, fontSize: 14, lineHeight: 20 },
  terminosEnlace: { color: MINIMAL.tinta, fontSize: 14 },
  enlaceFila: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  apagado: { opacity: 0.45 },
  presionado: { opacity: 0.75 },
});
