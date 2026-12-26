import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const Base = Animated.createAnimatedComponent(Pressable);
const RESORTE = { damping: 18, stiffness: 320, mass: 0.6 };

export type AnimatedPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  escala?: number;
};

/**
 * Pressable que se comprime con un resorte al tocarlo.
 * Con "reducir movimiento" no escala: solo baja la opacidad.
 */
export function AnimatedPressable({ style, escala = 0.97, onPressIn, onPressOut, ...props }: AnimatedPressableProps) {
  const reducir = useReducedMotion();
  const presion = useSharedValue(0);
  const animado = useAnimatedStyle(() => (
    reducir
      ? { opacity: 1 - presion.value * 0.2 }
      : { transform: [{ scale: 1 - presion.value * (1 - escala) }] }
  ));

  return (
    <Base
      {...props}
      onPressIn={(e) => {
        presion.value = reducir ? 1 : withSpring(1, RESORTE);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        presion.value = reducir ? 0 : withSpring(0, RESORTE);
        onPressOut?.(e);
      }}
      style={[style, animado]}
    />
  );
}
