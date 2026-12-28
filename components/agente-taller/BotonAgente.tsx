import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { Sparkles } from 'lucide-react-native';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { useAgenteTaller } from '@/context/AgenteTallerContext';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';

/** Acceso permanente al agente: pastilla oscura junto a la acción principal, con badge proactivo. */
export function BotonAgente({ etiqueta = 'Agente', ancho }: { etiqueta?: string; ancho?: boolean }) {
  const { disponible, abrir, alertasCount } = useAgenteTaller();
  const reducir = useReducedMotion();
  const escala = useSharedValue(reducir ? 1 : 0.85);

  useEffect(() => {
    escala.value = reducir ? 1 : withSpring(1, { damping: 12, stiffness: 180 });
  }, [escala, reducir]);

  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  if (!disponible) return null;

  const badgeTexto = alertasCount > 9 ? '9+' : String(alertasCount);

  return (
    <Animated.View style={[estilo, ancho && s.ancho]}>
      <AnimatedPressable
        onPress={abrir}
        style={[s.pastilla, ancho && s.pastillaAncha]}
        accessibilityRole="button"
        accessibilityLabel={
          alertasCount > 0
            ? `Agente del taller, ${alertasCount} alertas activas`
            : 'Agente del taller'
        }
        testID="boton-agente"
      >
        <Sparkles size={17} color={AGENTE.marca} />
        <Text style={s.texto}>{etiqueta}</Text>
        {alertasCount > 0 ? (
          <View style={s.badge} testID="boton-agente-badge">
            <Text style={s.badgeTexto}>{badgeTexto}</Text>
          </View>
        ) : null}
      </AnimatedPressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  ancho: { alignSelf: 'stretch' },
  pastilla: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    minHeight: 48, paddingHorizontal: 12, borderRadius: 24,
    backgroundColor: AGENTE.fondo, borderWidth: 1, borderColor: AGENTE.marca,
  },
  pastillaAncha: { minHeight: 44, borderRadius: 10 },
  texto: { fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold, fontSize: 14, color: AGENTE.tinta },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: AGENTE.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTexto: {
    fontFamily: TYPOGRAPHY.fontFamily.sansBold,
    fontSize: 11,
    color: '#FFFFFF',
    lineHeight: 14,
  },
});
