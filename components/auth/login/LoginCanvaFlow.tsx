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
import {
  MINIMAL_ESPACIO as E,
  MINIMAL_MEDIDA as M,
  MINIMAL_RADIO as R,
  MINIMAL_TEXTO as T,
  MINIMAL,
  MINIMAL_ESTADO,
  MINIMAL_FUENTE,
} from '@/components/minimal/tokens';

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

export type LoginStep = 'accounts' | 'methods' | 'email' | 'code';
export type EmailAuthMode = 'code' | 'password';

type Props = {
  step: LoginStep;
  emailMode?: EmailAuthMode;
  onEmailModeChange?: (mode: EmailAuthMode) => void;
  connectedAccounts: ConnectedGoogleAccount[];
  googleLoading: boolean;
  emailLoading: boolean;
  codeLoading?: boolean;
  email: string;
  password: string;
  otpCode?: string;
  resendCooldown?: number;
  emailError?: string;
  passwordError?: string;
  codeError?: string;
  loginError?: string;
  infoMessage?: string;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onOtpCodeChange?: (v: string) => void;
  onAccountTap: (email: string) => void;
  onUseAnotherGoogle: () => void;
  onGoMethods: () => void;
  onGoAccounts: () => void;
  onGoEmail: () => void;
  onClearGoogleAccounts: () => void;
  onEmailLogin: () => void;
  onRequestEmailCode?: () => void;
  onVerifyEmailCode?: () => void;
  onResendEmailCode?: () => void;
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
  keyboardType,
  inter,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder: string;
  error?: string;
  secure?: boolean;
  keyboardType?: 'default' | 'email-address' | 'number-pad';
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
        keyboardType={keyboardType}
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
    emailMode = 'code',
    onEmailModeChange,
    connectedAccounts,
    googleLoading,
    emailLoading,
    codeLoading = false,
    email,
    password,
    otpCode = '',
    resendCooldown = 0,
    emailError,
    passwordError,
    codeError,
    loginError,
    infoMessage,
    onEmailChange,
    onPasswordChange,
    onOtpCodeChange,
    onAccountTap,
    onUseAnotherGoogle,
    onGoMethods,
    onGoAccounts,
    onGoEmail,
    onClearGoogleAccounts,
    onEmailLogin,
    onRequestEmailCode,
    onVerifyEmailCode,
    onResendEmailCode,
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
          <TextoMinimal size={14} color={MINIMAL.tenue}>Quitar las cuentas de este dispositivo</TextoMinimal>
        </Pressable>
      </>
    );
  } else if (step === 'methods') {
    cuerpo = (
      <>
        <Cabecera
          title="Inicia sesión en tu taller"
          subtitle="Elige cómo quieres entrar a MecaniMóvil Proveedores."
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
              <TextoMinimal size={14} color={MINIMAL.tenue}>Código al correo o contraseña</TextoMinimal>
            </View>
            <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
          </Pressable>
        </View>

        <Terminos checked={acceptTerms} onToggle={onToggleAcceptTerms} error={termsError} />
      </>
    );
  } else if (step === 'code') {
    const digitos = otpCode.replace(/\D/g, '').slice(0, 6);
    const cajas = Array.from({ length: 6 }, (_, i) => digitos[i] || '');
    cuerpo = (
      <>
        <Cabecera
          title="Revisa tu correo"
          subtitle="Escribe los 6 dígitos que te enviamos."
          onBack={onGoEmail}
        />

        <View style={s.correoCard}>
          <Mail size={18} color={MINIMAL.secundario} strokeWidth={1.7} />
          <View style={s.filaTexto}>
            <TextoMinimal size={13} color={MINIMAL.tenue}>Enviado a</TextoMinimal>
            <TextoMinimal peso="medio" size={15} numberOfLines={1}>{email}</TextoMinimal>
          </View>
        </View>

        {loginError || codeError ? (
          <View style={s.error}>
            <TextoMinimal size={15} color={MINIMAL_ESTADO.rechazada.texto}>
              {codeError || loginError}
            </TextoMinimal>
          </View>
        ) : null}

        {infoMessage ? (
          <View style={s.infoBox}>
            <TextoMinimal size={14} color={MINIMAL.secundario}>{infoMessage}</TextoMinimal>
          </View>
        ) : null}

        <View style={s.otpWrap}>
          <View style={s.otpCajas} pointerEvents="none">
            {cajas.map((ch, idx) => (
              <View
                key={idx}
                style={[
                  s.otpCaja,
                  idx === digitos.length && s.otpCajaActiva,
                  ch ? s.otpCajaLlena : null,
                ]}
              >
                <TextoMinimal peso="semi" size={22}>{ch}</TextoMinimal>
              </View>
            ))}
          </View>
          <TextInput
            value={digitos}
            onChangeText={(txt) => onOtpCodeChange?.(txt.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            placeholder="000000"
            placeholderTextColor="transparent"
            accessibilityLabel="Código de 6 dígitos"
            style={[s.otpInputOverlay, sinContorno]}
          />
        </View>

        <View style={s.otpEnlaces}>
          <Pressable
            onPress={onResendEmailCode}
            disabled={resendCooldown > 0 || codeLoading}
            accessibilityRole="button"
            accessibilityLabel={resendCooldown > 0 ? `Reenviar código en ${resendCooldown} segundos` : 'Reenviar código'}
            style={({ pressed }) => [
              s.botonEnlace,
              (resendCooldown > 0 || codeLoading) && s.apagado,
              pressed && s.presionado,
              webCursor,
            ]}
          >
            <TextoMinimal size={14} color={MINIMAL.tenue}>
              {resendCooldown > 0 ? `¿No llegó? Reenviar en ${resendCooldown}s` : '¿No llegó? '}
            </TextoMinimal>
            {resendCooldown <= 0 ? (
              <TextoMinimal peso="semi" size={14} color={MINIMAL.tinta}>Reenviar código</TextoMinimal>
            ) : null}
          </Pressable>

          <Pressable
            onPress={onGoEmail}
            accessibilityRole="button"
            accessibilityLabel="Cambiar correo"
            style={({ pressed }) => [s.botonEnlace, pressed && s.presionado, webCursor]}
          >
            <TextoMinimal peso="semi" size={14} color={MINIMAL.tinta}>Cambiar correo</TextoMinimal>
          </Pressable>

          <TextoMinimal size={13} color={MINIMAL.tenue} style={s.ayudaCentro}>
            Revisa también la carpeta de correo no deseado.
          </TextoMinimal>
        </View>

        <View style={s.acciones}>
          <BotonBlanco
            label={codeLoading ? 'Verificando…' : 'Entrar'}
            onPress={() => onVerifyEmailCode?.()}
            loading={codeLoading}
            disabled={digitos.length !== 6}
          />
        </View>
      </>
    );
  } else {
    const modoCodigo = emailMode === 'code';
    cuerpo = (
      <>
        <Cabecera
          title={modoCodigo ? 'Entra con tu correo' : 'Inicia sesión'}
          subtitle={
            modoCodigo
              ? 'Sirve para el administrador del taller y para sus mecánicos.'
              : 'Usa tu usuario o correo del taller.'
          }
          onBack={onGoMethods}
        />

        <View style={s.selectorModo} accessibilityRole="tablist">
          <Pressable
            onPress={() => onEmailModeChange?.('code')}
            accessibilityRole="tab"
            accessibilityState={{ selected: modoCodigo }}
            style={[s.tabModo, modoCodigo && s.tabModoActivo, webCursor]}
          >
            <TextoMinimal peso={modoCodigo ? 'semi' : 'medio'} size={14} color={modoCodigo ? MINIMAL.tinta : MINIMAL.tenue}>
              Código al correo
            </TextoMinimal>
          </Pressable>
          <Pressable
            onPress={() => onEmailModeChange?.('password')}
            accessibilityRole="tab"
            accessibilityState={{ selected: !modoCodigo }}
            style={[s.tabModo, !modoCodigo && s.tabModoActivo, webCursor]}
          >
            <TextoMinimal peso={!modoCodigo ? 'semi' : 'medio'} size={14} color={!modoCodigo ? MINIMAL.tinta : MINIMAL.tenue}>
              Contraseña
            </TextoMinimal>
          </Pressable>
        </View>

        {loginError ? (
          <View style={s.error}>
            <TextoMinimal size={15} color={MINIMAL_ESTADO.rechazada.texto}>{loginError}</TextoMinimal>
          </View>
        ) : null}

        <Campo
          label={modoCodigo ? 'Correo electrónico' : 'Usuario o correo'}
          value={email}
          onChangeText={onEmailChange}
          placeholder={modoCodigo ? 'sebastian@example.com' : 'usuario o ejemplo@correo.com'}
          error={emailError}
          keyboardType="email-address"
          inter={inter}
        />

        {modoCodigo ? (
          <TextoMinimal size={14} color={MINIMAL.tenue} style={s.notaCodigo}>
            Te enviaremos un código de 6 dígitos. Al entrar, verás lo que corresponde a tu cuenta.
          </TextoMinimal>
        ) : (
          <Campo
            label="Contraseña"
            value={password}
            onChangeText={onPasswordChange}
            placeholder="••••••••"
            error={passwordError}
            secure
            inter={inter}
          />
        )}

        <View style={s.acciones}>
          {modoCodigo ? (
            <BotonBlanco
              label={codeLoading ? 'Enviando…' : 'Enviar código'}
              onPress={() => onRequestEmailCode?.()}
              loading={codeLoading}
              disabled={!acceptTerms}
            />
          ) : (
            <BotonBlanco
              label={emailLoading ? 'Entrando…' : 'Iniciar sesión'}
              onPress={onEmailLogin}
              loading={emailLoading}
              disabled={!acceptTerms}
            />
          )}
          <BotonOscuro label="Registrar mi taller" onPress={() => onGoRegister(email)} />
        </View>

        <Terminos checked={acceptTerms} onToggle={onToggleAcceptTerms} error={termsError} />
      </>
    );
  }

  return (
    <FuenteMinimalContext.Provider value={inter}>
      <View style={[s.flujo, ancho && s.flujoAncho]}>{cuerpo}</View>
    </FuenteMinimalContext.Provider>
  );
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
  selectorModo: {
    flexDirection: 'row',
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.pildora,
    padding: 4,
    gap: 4,
    marginBottom: E.lg,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  tabModo: {
    flex: 1,
    minHeight: M.controlMinimo,
    borderRadius: R.pildora,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: E.md,
  },
  tabModoActivo: {
    backgroundColor: MINIMAL.elevado,
  },
  campo: { gap: E.sm, marginBottom: E.entreCampos },
  input: {
    minHeight: M.control,
    borderRadius: R.control,
    paddingHorizontal: E.lg,
    paddingVertical: E.md,
    ...T.cuerpo,
    fontSize: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    color: MINIMAL.tinta,
  },
  inputError: { borderColor: MINIMAL_ESTADO.rechazada.texto },
  notaCodigo: {
    marginTop: -E.sm,
    marginBottom: E.lg,
    lineHeight: 20,
  },
  correoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: E.md,
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: E.lg,
    paddingVertical: E.md,
    marginBottom: E.lg,
  },
  otpWrap: {
    position: 'relative',
    marginBottom: E.lg,
  },
  otpCajas: {
    flexDirection: 'row',
    gap: E.sm,
    justifyContent: 'space-between',
  },
  otpCaja: {
    flex: 1,
    minHeight: 56,
    borderRadius: R.control,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpCajaActiva: {
    borderColor: MINIMAL.tinta,
  },
  otpCajaLlena: {
    backgroundColor: MINIMAL.elevado,
  },
  otpInputOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.02,
    fontSize: 16,
    color: MINIMAL.tinta,
  },
  otpEnlaces: {
    alignItems: 'center',
    gap: E.xs,
    marginBottom: E.lg,
  },
  botonEnlace: {
    minHeight: M.controlMinimo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: E.md,
  },
  ayudaCentro: {
    textAlign: 'center',
    marginTop: E.xs,
  },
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
  infoBox: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.control,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: E.md,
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
