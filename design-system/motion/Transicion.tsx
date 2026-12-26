import React from 'react';
import { Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';

// El resorte de layout solo existe en nativo; en web se usa una curva corta.
const REACOMODO = Platform.OS === 'web'
  ? LinearTransition.duration(220)
  : LinearTransition.springify().damping(20).stiffness(220);

/** Entra con un fundido leve y se reacomoda cuando cambia la lista. Quieto con "reducir movimiento". */
export function Transicion({ children, entrar = true, style }: {
  children: React.ReactNode;
  entrar?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reducir = useReducedMotion();
  return (
    <Animated.View
      entering={!reducir && entrar ? FadeInDown.duration(220) : undefined}
      layout={reducir ? undefined : REACOMODO}
      style={style}
    >
      {children}
    </Animated.View>
  );
}
