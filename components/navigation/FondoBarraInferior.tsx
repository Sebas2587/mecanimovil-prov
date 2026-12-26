import React from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { SURFACE } from '@/app/design-system/tokens';

/** Fondo translúcido de la barra inferior: blur nativo en iOS, backdrop-filter en web. */
export function FondoBarraInferior() {
  if (Platform.OS === 'ios') {
    return <BlurView tint="light" intensity={80} style={StyleSheet.absoluteFill} />;
  }
  return <View style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? s.web : s.solido]} />;
}

const s = StyleSheet.create({
  web: {
    backgroundColor: SURFACE.translucent,
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
  } as ViewStyle,
  solido: { backgroundColor: SURFACE.translucentSolid },
});
