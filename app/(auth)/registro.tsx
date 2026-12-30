import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  StatusBar,
  Pressable,
  TextInput,
  ActivityIndicator,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronLeft } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { showAlert } from '@/utils/platformAlert';
import LegalFooterLinks from '@/components/legal/LegalFooterLinks';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_ESTADO, MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { useFuenteMinimal } from '@/components/minimal/fuente';

const LOGO = require('@/assets/images/logo_blanco_mecanimovil.png');

const ERROR_MESSAGES: { [key: string]: string } = {
  'A user with that username already exists.':
    'Este nombre de usuario ya está en uso. Prueba con otro correo.',
  'user with this email already exists.':
    'Este correo electrónico ya está registrado. ¿Ya tienes una cuenta?',
  'This password is too common.': 'La contraseña es muy común. Por favor, usa una más segura.',
  'This password is entirely numeric.': 'La contraseña no puede ser solo números.',
  'The password is too similar to the username.': 'La contraseña es muy similar a tu usuario.',
  'This password is too short.': 'La contraseña es muy corta. Usa al menos 8 caracteres.',
  'Enter a valid email address.': 'Por favor, ingresa un correo electrónico válido.',
};

const getErrorMessage = (error: any): string => {
  if (
    error.message?.includes('Network') ||
    error.message?.includes('network') ||
    error.code === 'ERR_NETWORK'
  ) {
    return 'No hay conexión a internet. Por favor, verifica tu conexión e intenta nuevamente.';
  }

  if (error.response?.status === 500) {
    return 'Error en el servidor. Por favor, intenta más tarde.';
  }

  if (error.response?.status === 503) {
    return 'El servicio no está disponible temporalmente. Por favor, intenta más tarde.';
  }

  if (error.response?.data) {
    const data = error.response.data;

    if (data.username) {
      const msg = Array.isArray(data.username) ? data.username[0] : data.username;
      return ERROR_MESSAGES[msg] || `Usuario: ${msg}`;
    }

    if (data.email) {
      const msg = Array.isArray(data.email) ? data.email[0] : data.email;
      return ERROR_MESSAGES[msg] || `Correo: ${msg}`;
    }

    if (data.password) {
      const msg = Array.isArray(data.password) ? data.password[0] : data.password;
      return ERROR_MESSAGES[msg] || `Contraseña: ${msg}`;
    }

    if (data.non_field_errors) {
      const msg = Array.isArray(data.non_field_errors)
        ? data.non_field_errors[0]
        : data.non_field_errors;
      return ERROR_MESSAGES[msg] || msg;
    }

    if (data.error) {
      return ERROR_MESSAGES[data.error] || data.error;
    }

    if (data.detail) {
      return ERROR_MESSAGES[data.detail] || data.detail;
    }
  }

  if (error.message && ERROR_MESSAGES[error.message]) {
    return ERROR_MESSAGES[error.message];
  }

  return (
    error.message ||
    'Ha ocurrido un error al registrar tu cuenta. Por favor, intenta nuevamente.'
  );
};

export default function RegistroScreen() {
  const params = useLocalSearchParams<{
    email?: string;
    firstName?: string;
    lastName?: string;
  }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { registro, limpiarStorage } = useAuth();

  const [formData, setFormData] = useState({
    nombre: '',
    correo: '',
    contrasena: '',
    confirmarContrasena: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | undefined>();

  useEffect(() => {
    const prefillName = [params.firstName, params.lastName].filter(Boolean).join(' ').trim();
    if (prefillName || params.email) {
      setFormData((prev) => ({
        ...prev,
        nombre: prefillName || prev.nombre,
        correo: typeof params.email === 'string' ? params.email : prev.correo,
      }));
    }
  }, [params.email, params.firstName, params.lastName]);

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    if (errorMessage) setErrorMessage(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const validateForm = (): string | null => {
    if (!formData.nombre.trim()) return 'El nombre es requerido';
    if (!formData.correo.trim()) return 'El correo electrónico es requerido';

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.correo)) {
      return 'Por favor ingresa un correo electrónico válido';
    }

    if (!formData.contrasena) return 'La contraseña es requerida';
    if (formData.contrasena.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres';
    }
    if (formData.contrasena !== formData.confirmarContrasena) {
      return 'Las contraseñas no coinciden';
    }
    if (!acceptTerms) {
      return 'Debes aceptar los términos y la política de privacidad';
    }
    return null;
  };

  const handleRegister = async () => {
    setErrorMessage(null);

    const validationError = validateForm();
    if (validationError) {
      setErrorMessage(validationError);
      if (validationError.includes('términos')) setTermsError(validationError);
      return;
    }

    setIsLoading(true);
    try {
      await limpiarStorage();

      let username = formData.correo.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
      if (username.length < 3) username = `${username}123`;
      if (username.length > 30) username = username.substring(0, 30);

      await registro({
        username,
        email: formData.correo.toLowerCase().trim(),
        password: formData.contrasena,
        first_name: formData.nombre.trim(),
        acepta_terminos: true,
      });

      router.replace('/(onboarding)/tipo-cuenta');
    } catch (error: any) {
      const friendlyMessage = getErrorMessage(error);
      setErrorMessage(friendlyMessage);

      if (error.code === 'ERR_NETWORK' || error.message?.includes('Network')) {
        showAlert(
          'Sin Conexión',
          'No se pudo conectar al servidor. Por favor, verifica tu conexión a internet.',
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const goToLogin = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(auth)/login');
  };

  const inter = useFuenteMinimal();

  const campo = (
    label: string,
    field: keyof typeof formData,
    placeholder: string,
    extra?: object,
  ) => (
    <View style={styles.campo}>
      <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>{label}</TextoMinimal>
      <TextInput
        value={formData[field]}
        onChangeText={(v) => handleInputChange(field, v)}
        placeholder={placeholder}
        placeholderTextColor={MINIMAL.apagado}
        selectionColor={MINIMAL.tinta}
        editable={!isLoading}
        accessibilityLabel={label}
        style={[styles.input, inter ? { fontFamily: MINIMAL_FUENTE.regular } : null, sinContorno]}
        {...extra}
      />
    </View>
  );

  const scrollContent = (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.scrollInner,
        {
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 28,
          flexGrow: 1,
        },
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'web' ? undefined : 'on-drag'}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.logoWrap}>
        <Image source={LOGO} style={styles.logo} resizeMode="contain" />
      </View>

      <Pressable
        onPress={goToLogin}
        style={styles.volver}
        accessibilityRole="button"
        accessibilityLabel="Volver a iniciar sesión"
      >
        <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
      </Pressable>

      <TextoMinimal peso="semi" size={32} style={styles.titulo} accessibilityRole="header">Crear cuenta</TextoMinimal>
      <TextoMinimal size={16} color={MINIMAL.tenue} style={styles.bajada}>
        Únete como proveedor.
      </TextoMinimal>

      {errorMessage ? (
        <View style={styles.error}>
          <TextoMinimal size={15} color={MINIMAL_ESTADO.rechazada.texto}>{errorMessage}</TextoMinimal>
        </View>
      ) : null}

      {campo('Nombre completo', 'nombre', 'Tu nombre', { autoCapitalize: 'words' })}
      {campo('Correo electrónico', 'correo', 'ejemplo@correo.com', {
        autoCapitalize: 'none',
        autoCorrect: false,
        keyboardType: 'email-address',
      })}
      {campo('Contraseña', 'contrasena', 'Mínimo 8 caracteres', {
        autoCapitalize: 'none',
        autoCorrect: false,
        secureTextEntry: true,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
      })}
      {campo('Confirmar contraseña', 'confirmarContrasena', 'Repite tu contraseña', {
        autoCapitalize: 'none',
        autoCorrect: false,
        secureTextEntry: true,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
      })}

      <View style={styles.terminosFila}>
        <Pressable
          testID="legal-consent-checkbox"
          onPress={() => {
            setAcceptTerms((v) => !v);
            if (termsError) setTermsError(undefined);
          }}
          accessibilityRole="checkbox"
          accessibilityLabel="Acepto los términos de uso y la política de privacidad"
          accessibilityState={{ checked: acceptTerms }}
          style={styles.casillaToque}
        >
          <View style={[styles.casilla, acceptTerms && styles.casillaMarcada]}>
            {acceptTerms ? <Check size={14} color={MINIMAL.sobreBlanco} strokeWidth={2.4} /> : null}
          </View>
        </Pressable>
        <LegalFooterLinks variant="register" textStyle={styles.terminosTexto} linkStyle={styles.terminosEnlace} />
      </View>
      {termsError ? (
        <TextoMinimal size={14} color={MINIMAL_ESTADO.rechazada.texto} style={styles.termsError}>{termsError}</TextoMinimal>
      ) : null}

      <Pressable
        onPress={handleRegister}
        disabled={isLoading || !acceptTerms}
        accessibilityRole="button"
        accessibilityLabel="Crear cuenta"
        accessibilityState={{ disabled: isLoading || !acceptTerms, busy: isLoading }}
        style={({ pressed }) => [
          styles.botonBlanco,
          (isLoading || !acceptTerms) && styles.apagado,
          pressed && styles.presionado,
        ]}
      >
        {isLoading ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : null}
        <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
          {isLoading ? 'Creando cuenta…' : 'Crear cuenta'}
        </TextoMinimal>
      </Pressable>

      <Pressable onPress={goToLogin} style={styles.botonOscuro} accessibilityRole="button" accessibilityLabel="Inicia sesión">
        <TextoMinimal peso="medio" size={16}>Inicia sesión</TextoMinimal>
      </Pressable>
    </ScrollView>
  );

  return (
    <FuenteMinimalContext.Provider value={inter}>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          {Platform.OS === 'web' ? (
            scrollContent
          ) : (
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              {scrollContent}
            </TouchableWithoutFeedback>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  scrollInner: {
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  logoWrap: { alignItems: 'center', marginBottom: 8 },
  logo: { width: 148, height: 38 },
  volver: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MINIMAL.tarjeta,
    marginBottom: 16,
    marginLeft: -6,
  },
  titulo: { lineHeight: 38, letterSpacing: -0.6 },
  bajada: { marginTop: 10, lineHeight: 23, marginBottom: 24 },
  campo: { gap: 8, marginBottom: 14 },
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
  error: {
    backgroundColor: MINIMAL_ESTADO.rechazada.fondo,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  terminosFila: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, marginBottom: 8 },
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
  termsError: { marginBottom: 8 },
  botonBlanco: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  botonOscuro: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  apagado: { opacity: 0.45 },
  presionado: { opacity: 0.75 },
});

const sinContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
