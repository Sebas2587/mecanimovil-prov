import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { rutaPermitida } from '@/utils/permisosTaller';
import { SURFACE, SURFACE_RADIUS } from '@/design-system/tokens/surface';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import { COLORS } from '@/app/design-system/tokens/colors';

/** Envuelve cada pantalla: sin permiso, la pantalla no llega a montarse. */
export function GuardaRol({ ruta, children }: { ruta: string; children: React.ReactNode }) {
  const { isAuthenticated, rolTaller, estadoProveedor } = useAuth();
  if (!isAuthenticated || rutaPermitida(rolTaller, estadoProveedor?.permisos, ruta)) {
    return <>{children}</>;
  }
  return <SinAcceso />;
}

export function guardarPantalla({ children, route }: { children: React.ReactNode; route: { name: string } }) {
  return <GuardaRol ruta={route.name}>{children}</GuardaRol>;
}

export function SinAcceso() {
  return (
    <SafeAreaView style={s.pantalla}>
      <View style={s.caja}>
        <View style={s.icono}><Lock size={22} color={COLORS.institutional.primary} /></View>
        <Text style={s.titulo} accessibilityRole="header">No tienes acceso a esta sección</Text>
        <Text style={s.cuerpo}>Tu cuenta no la tiene habilitada. Pídesela al dueño o gerente del taller.</Text>
        <Pressable
          onPress={() => router.replace('/(tabs)')}
          style={s.boton}
          accessibilityRole="button"
          accessibilityLabel="Volver a Hoy"
        >
          <Text style={s.botonTexto}>Volver a Hoy</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: SURFACE.canvas, justifyContent: 'center', padding: 24 },
  caja: { alignSelf: 'center', width: '100%', maxWidth: 360, alignItems: 'center', gap: 12 },
  icono: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: SURFACE.brandSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  titulo: {
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold, fontSize: 18, color: SURFACE.ink, textAlign: 'center',
  },
  cuerpo: { fontFamily: TYPOGRAPHY.fontFamily.sansRegular, fontSize: 15, color: SURFACE.neutral, textAlign: 'center' },
  boton: {
    minHeight: 48, alignSelf: 'stretch', borderRadius: SURFACE_RADIUS.control,
    backgroundColor: COLORS.institutional.primary, alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  botonTexto: { fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold, fontSize: 16, color: '#FFFFFF' },
});
