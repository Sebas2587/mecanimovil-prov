import React from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
  useWindowDimensions,
} from 'react-native';
import { ChevronRight, Mail, UserMinus } from 'lucide-react-native';
import type { ConnectedGoogleAccount } from '@/hooks/auth/useGoogleSignInFlow';
import { GoogleLogoMark } from '@/components/auth/GoogleLogoMark';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import ConsentimientoMinimal from '@/components/minimal/ConsentimientoMinimal';
import EncabezadoMinimal from '@/components/minimal/EncabezadoMinimal';
import { MINIMAL_ESPACIO as E, MINIMAL_MEDIDA as M, MINIMAL_RADIO as R, MINIMAL_TEXTO as T, MINIMAL, MINIMAL_ESTADO, MINIMAL_FUENTE } from '@/components/minimal/tokens';

const LOGO = require('@/assets/images/logo_blanco_mecanimovil.png');

function Cabecera({ title, subtitle, onBack }: { title: string; subtitle: string; onBack?: () => void }) {
  const { width } = useWindowDimensions();
  return (
    <EncabezadoMinimal
      title={title}
      subtitle={subtitle}
      onBack={onBack}
      distribuir={width < 768}
      marca={<Image source={LOGO} style={s.logo} resizeMode="contain" accessibilityLabel="Mecanímóvil" />}
    />
  );
}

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

function Terminos({ checked, onToggle, error }: { checked: boolean; onToggle: () => void; error?: string }) {
  return (
    <View style={s.terminos}>
      <ConsentimientoMinimal checked={checked} onToggle={onToggle} error={error} accion="ingresar" />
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

  const { width: anchoVentana } = useWindowDimensions();
  const ancho = anchoVentana >= 768;
  let cuerpo: React.ReactNode = null;

  if (step === 'accounts') {
    cuerpo = (
      <>
        <Cabecera title="¿Con qué cuenta continuarás?" subtitle="Elige una cuenta para entrar rápido o usa otra." />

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
        <Cabecera
          title="Inicia sesión o regístrate"
          subtitle="Elige cómo quieres acceder a tu cuenta."
          onBack={connectedAccounts.length > 0 ? onGoAccounts : undefined}
        />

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
              <TextoMinimal size={14} color={MINIMAL.tenue}>Acceso rápido con Google</TextoMinimal>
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
        <Cabecera title="Inicia sesión" subtitle="Usa tu usuario o correo del taller." onBack={onGoMethods} />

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

  return <FuenteMinimalContext.Provider value={inter}><View style={[s.flujo, ancho && s.flujoAncho]}>{cuerpo}</View></FuenteMinimalContext.Provider>;
}

const s = StyleSheet.create({
  flujo: { flexGrow: 1 },
  flujoAncho: { flexGrow: 0, marginVertical: 'auto' },

  logo: { width: 112, height: 20, opacity: 0.72 },
  lista: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.tarjeta,
    overflow: 'hidden',
  },
  fila: {
    minHeight: M.fila,
    paddingHorizontal: E.lg,
    paddingVertical: E.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.md,
  },
  filaBorde: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MINIMAL.borde,
  },
  filaTexto: { flex: 1, minWidth: 0, gap: E.xs },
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
  campo: { gap: E.sm, marginBottom: E.entreCampos },
  input: {
    minHeight: M.control,
    borderRadius: R.control,
    paddingHorizontal: E.lg,
    paddingVertical: E.md,
    ...T.cuerpo,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
  },
  inputError: { borderColor: MINIMAL_ESTADO.rechazada.texto },
  acciones: { gap: E.md, marginTop: E.md, marginBottom: E.lg },
  botonBlanco: {
    minHeight: M.control,
    borderRadius: R.pildora,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: E.sm,
    paddingHorizontal: E.xl,
  },
  botonOscuro: {
    minHeight: M.control,
    borderRadius: R.pildora,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: E.sm,
    paddingHorizontal: E.xl,
  },
  error: {
    backgroundColor: MINIMAL_ESTADO.rechazada.fondo,
    borderRadius: R.control,
    padding: E.lg,
    marginBottom: E.entreCampos,
  },
  terminos: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: E.xxl },
  enlaceFila: {
    minHeight: M.controlMinimo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: E.sm,
    marginTop: E.sm,
  },
  apagado: { opacity: 0.45 },
  presionado: { opacity: 0.75 },
});
