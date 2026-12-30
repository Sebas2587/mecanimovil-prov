import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { MINIMAL_ESPACIO as E, MINIMAL_MEDIDA as M } from '@/components/minimal/tokens';
import {
  useGoogleSignInFlow,
  getConnectedGoogleAccountsAsync,
  clearConnectedGoogleAccountsAsync,
} from '@/hooks/auth/useGoogleSignInFlow';
import { LoginCanvaFlow, type LoginStep } from '@/components/auth/login/LoginCanvaFlow';
import { navigateAfterLogin } from '@/utils/auth/navigateAfterLogin';
import { COLORS, SPACING } from '@/app/design-system/tokens';
import { hostScreenStyles } from '@/app/design-system/components';


export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { login, loginWithGoogle } = useAuth();

  const [connectedAccounts, setConnectedAccounts] = useState<
    Awaited<ReturnType<typeof getConnectedGoogleAccountsAsync>>
  >([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [step, setStep] = useState<LoginStep | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loginError, setLoginError] = useState<string | null>(null);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [termsError, setTermsError] = useState<string | undefined>();

  const ensureAcceptTerms = useCallback(() => {
    if (acceptTerms) {
      setTermsError(undefined);
      return true;
    }
    const msg = 'Debes aceptar los términos y la política de privacidad';
    setTermsError(msg);
    return false;
  }, [acceptTerms]);

  const handleGoogleSuccess = useCallback(
    async (result: { success: boolean; estadoProveedor?: any }) => {
      if (result.success) {
        const navigated = navigateAfterLogin(router, result.estadoProveedor);
        if (!navigated) {
          router.replace('/');
        }
      }
    },
    [router],
  );

  const { googleLoading, signInWithAccountChooser } = useGoogleSignInFlow(
    async (idToken: string, flow?: 'login' | 'register') => {
      const result = await loginWithGoogle(idToken, flow, true);
      if (result.success) {
        await handleGoogleSuccess(result);
      }
      return result;
    },
    {
      flow: 'login',
      onUserNotFound: (profile?: {
        email?: string;
        given_name?: string;
        family_name?: string;
      }) => {
        router.push({
          pathname: '/registro',
          params: {
            email: profile?.email || '',
            firstName: profile?.given_name || '',
            lastName: profile?.family_name || '',
          },
        } as any);
      },
    },
  );

  const reloadAccounts = async () => {
    const list = await getConnectedGoogleAccountsAsync();
    setConnectedAccounts(list);
    setAccountsLoaded(true);
    return list;
  };

  useEffect(() => {
    reloadAccounts();
  }, []);

  useEffect(() => {
    if (!googleLoading && accountsLoaded) reloadAccounts();
  }, [googleLoading, accountsLoaded]);

  useEffect(() => {
    if (!accountsLoaded) return;
    if (step !== null) return;
    setStep(connectedAccounts.length > 0 ? 'accounts' : 'methods');
  }, [accountsLoaded, connectedAccounts.length, step]);

  const validateLoginForm = () => {
    const next: { email?: string; password?: string } = {};
    const identifier = email.trim();
    if (!identifier) {
      next.email = 'El usuario o correo es requerido';
    } else if (identifier.includes('@') && !/\S+@\S+\.\S+/.test(identifier)) {
      next.email = 'Correo electrónico no válido';
    }
    if (!password) next.password = 'La contraseña es requerida';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      const message = Object.values(next).join('\n');
      setLoginError(message);
      return false;
    }
    setLoginError(null);
    return true;
  };

  const handleEmailLogin = async () => {
    if (!ensureAcceptTerms()) return;
    if (!validateLoginForm()) return;
    setEmailLoading(true);
    setLoginError(null);
    try {
      const { estadoProveedor: estadoActual } = await login(email.trim(), password, true, true);
      const navigated = navigateAfterLogin(router, estadoActual);
      if (!navigated) {
        router.replace('/');
      }
    } catch (error: any) {
      const original = error?.message || '';
      const credencialesInvalidas = /no autorizado|credenciales proporcionadas|unauthorized|invalid credentials|correo electrónico o contraseña incorrectos|credenciales inválidas/i.test(original);
      const message = credencialesInvalidas
        ? 'Usuario o contraseña incorrectos'
        : original || 'No pudimos iniciar sesión. Intenta nuevamente.';
      setLoginError(message);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleClearGoogleAccounts = async () => {
    await clearConnectedGoogleAccountsAsync();
    const fresh = await reloadAccounts();
    if (fresh.length === 0) setStep('methods');
  };

  const goRegister = (prefillEmail?: string) => {
    router.push({
      pathname: '/registro',
      params: { email: prefillEmail || email || '' },
    } as any);
  };

  const scrollContent = (
    <ScrollView
      style={hostScreenStyles.scroll}
      contentContainerStyle={[
        hostScreenStyles.scrollInner,
        styles.scrollInner,
        { paddingTop: insets.top + E.md, paddingBottom: insets.bottom + E.xxl },
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'web' ? undefined : 'on-drag'}
      showsVerticalScrollIndicator={false}
    >
      {step === null ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color="#A1A1A6" />
        </View>
      ) : (
        <LoginCanvaFlow
          step={step}
          connectedAccounts={connectedAccounts}
          googleLoading={googleLoading}
          emailLoading={emailLoading}
          email={email}
          password={password}
          emailError={errors.email}
          passwordError={errors.password}
          loginError={loginError ?? undefined}
          onEmailChange={(v) => {
            setEmail(v);
            if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
            if (loginError) setLoginError(null);
          }}
          onPasswordChange={(v) => {
            setPassword(v);
            if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
            if (loginError) setLoginError(null);
          }}
          onAccountTap={(accountEmail) => {
            if (!ensureAcceptTerms()) return;
            if (!googleLoading) signInWithAccountChooser({ loginHint: accountEmail });
          }}
          onUseAnotherGoogle={() => {
            if (!ensureAcceptTerms()) return;
            if (!googleLoading) signInWithAccountChooser();
          }}
          onGoMethods={() => setStep('methods')}
          onGoAccounts={() => setStep('accounts')}
          onGoEmail={() => setStep('email')}
          onClearGoogleAccounts={handleClearGoogleAccounts}
          onEmailLogin={handleEmailLogin}
          onGoRegister={goRegister}
          acceptTerms={acceptTerms}
          onToggleAcceptTerms={() => {
            setAcceptTerms((v) => !v);
            if (termsError) setTermsError(undefined);
          }}
          termsError={termsError}
        />
      )}
    </ScrollView>
  );

  return (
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
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0B',
  },
  flex: {
    flex: 1,
  },
  scrollInner: {
    flexGrow: 1,
    maxWidth: M.anchoAcceso,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: E.margen,
  },
  loaderWrap: {
    paddingTop: 60,
    alignItems: 'center',
  },
});
