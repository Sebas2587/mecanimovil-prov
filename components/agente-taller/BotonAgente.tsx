import React, { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { Sparkles } from 'lucide-react-native';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { useAgenteTaller } from '@/context/AgenteTallerContext';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';

/** Acceso permanente al agente: pastilla oscura junto a la acción principal. */
export function BotonAgente({ etiqueta = 'Agente', ancho }: { etiqueta?: string; ancho?: boolean }) {
  const { disponible, abrir } = useAgenteTaller();
  const reducir = useReducedMotion();
  const escala = useSharedValue(reducir ? 1 : 0.85);

  useEffect(() => {
    escala.value = reducir ? 1 : withSpring(1, { damping: 12, stiffness: 180 });
  }, [escala, reducir]);

  const estilo = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));
  if (!disponible) return null;

  return (
    <Animated.View style={[estilo, ancho && s.ancho]}>
      <AnimatedPressable
        onPress={abrir}
        style={[s.pastilla, ancho && s.pastillaAncha]}
        accessibilityRole="button"
        accessibilityLabel="Agente del taller"
        testID="boton-agente"
      >
        <Sparkles size={17} color={AGENTE.marca} />
        <Text style={s.texto}>{etiqueta}</Text>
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
});
