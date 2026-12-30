import EncabezadoMinimal from '@/components/minimal/EncabezadoMinimal';
import { MINIMAL, MINIMAL_RADIO, MINIMAL_ESPACIO, MINIMAL_TEXTO } from '@/components/minimal/tokens';
import { ONBOARDING_OSCURO } from '@/components/minimal/paletaOnboarding';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { TextoOnboarding as Text } from '@/components/minimal/textoOnboarding';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import {
  OnboardingScreenLayout,
  OnboardingPrimaryButton,
  OnboardingNotice,
} from '@/components/onboarding';
import { InstitutionalIcon } from '@/components/ui/InstitutionalIcon';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { Card } from '@/app/design-system/components';
import { COLORS } from '@/app/design-system/tokens';

const I = ONBOARDING_OSCURO;

export default function RevisionScreen() {
  const { tipo } = useLocalSearchParams();
  const router = useRouter();
  const { logout } = useAuth();

  const handleVolverLogin = async () => {
    await logout();
    router.replace('/(auth)/login' as any);
  };

  const tipoLabel = tipo === 'taller' ? 'taller mecánico' : 'mecánico a domicilio';

  return (
    <OnboardingScreenLayout
      footer={<OnboardingPrimaryButton label="Volver al inicio de sesión" onPress={handleVolverLogin} />}
    >
      <EncabezadoMinimal
        title="Registro completado"
        subtitle={'Tu solicitud como ' + tipoLabel + ' fue enviada correctamente.'}
      />

      <Card elevated padding="host" style={{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }}>
        <InfoRow icon="time" color={I.primary} title="Tiempo de revisión">
          Nuestro equipo revisará tu solicitud en 24–48 horas hábiles.
        </InfoRow>
        <InfoRow icon="document-text" color={I.accentYellow} title="Verificación de documentos">
          Revisaremos tus documentos y tu información.
        </InfoRow>
        <InfoRow icon="mail" color={I.primary} title="Notificación por correo">
          Te avisaremos por email con el resultado de la revisión.
        </InfoRow>
        <InfoRow icon="shield-checkmark" color={I.semanticUp} title="Activación de cuenta" last>
          Una vez aprobado, podrás acceder y recibir solicitudes de servicio.
        </InfoRow>
      </Card>

      <Card elevated padding="host" style={[{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }, styles.stepsPanel]}>
        <Text accessibilityRole="header" style={{ color: '#F5F5F7', fontSize: 17, fontWeight: '600', marginBottom: 12 }}>Próximos pasos</Text>
        <Step n={1}>Mantén tu correo activo para recibir notificaciones.</Step>
        <Step n={2}>
          Prepara tu {tipo === 'taller' ? 'taller' : 'equipo'} para atender clientes.
        </Step>
        <Step n={3}>Cuando estés aprobado, ingresa a la app y comienza a trabajar.</Step>
      </Card>

      <OnboardingNotice>
        ¿Tienes preguntas? Escríbenos a{' '}
        <Text style={styles.contactEmail}>soporte@mecanimovil.com</Text>
      </OnboardingNotice>
    </OnboardingScreenLayout>
  );
}

function InfoRow({
  icon,
  color,
  title,
  children,
  last,
}: {
  icon: React.ComponentProps<typeof InstitutionalIcon>['name'];
  color: string;
  title: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <InstitutionalIcon name={icon} size={22} color={color} strokeWidth={ICON_STROKE_WIDTH} />
      <View style={styles.infoCopy}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoBody}>{children}</Text>
      </View>
    </View>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{n}</Text>
      </View>
      <Text style={styles.stepText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  iconRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(22, 163, 74, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: '700',
    color: I.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    color: I.muted,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 14,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: I.hairline,
  },
  infoCopy: { flex: 1 },
  infoTitle: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: '600',
    color: I.ink,
    marginBottom: 4,
  },
  infoBody: { fontSize: MINIMAL_TEXTO.secundario.fontSize, color: I.muted, lineHeight: 20 },
  stepsPanel: { marginTop: 16 },
  stepRow: { flexDirection: 'row', marginBottom: 12, alignItems: 'flex-start' },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: I.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },
  stepBadgeText: { color: '#0A0A0B', fontSize: MINIMAL_TEXTO.secundario.fontSize, fontWeight: '700' },
  stepText: { flex: 1, fontSize: MINIMAL_TEXTO.secundario.fontSize, color: I.body, lineHeight: 20 },
  contactEmail: { color: I.primary, fontWeight: '600' },
});
