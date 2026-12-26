import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AGENTE } from '@/design-system/tokens/agente';
import { haptics } from '@/utils/haptics';
import { elegirDestino, PUNTOS } from './snap';

type Props = {
  children: React.ReactNode;
  onCerrar: () => void;
  /** Punto pedido desde fuera (por ejemplo, al empezar a conversar). */
  punto?: number;
  /** Baja la hoja y avisa al terminar. */
  cerrando?: boolean;
};

const RESORTE = { damping: 22, stiffness: 210, mass: 0.9 };

/** Hoja que sube desde abajo y se arrastra por su asa entre tres alturas. */
export function AgenteSheet({ children, onCerrar, punto = 1, cerrando = false }: Props) {
  const reducir = useReducedMotion();
  const [disponible, setDisponible] = useState(0);
  const alto = useSharedValue(0);
  const inicio = useSharedValue(0);
  const actual = useRef(punto);
  // En web el navegador emite un click al soltar un arrastre: no debe contar como toque.
  const arrastrando = useRef(false);
  const marcar = () => { arrastrando.current = true; };
  const soltar = () => { setTimeout(() => { arrastrando.current = false; }, 80); };

  const medir = (e: LayoutChangeEvent) => setDisponible(Math.round(e.nativeEvent.layout.height));

  const mover = (destino: number) => {
    alto.value = reducir ? withTiming(destino, { duration: 0 }) : withSpring(destino, RESORTE);
  };

  useEffect(() => {
    actual.current = punto;
  }, [punto]);

  useEffect(() => {
    if (disponible > 0) mover(disponible * PUNTOS[actual.current]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disponible, punto]);

  useEffect(() => {
    if (!cerrando) return undefined;
    alto.value = withTiming(0, { duration: reducir ? 0 : 180 });
    const espera = setTimeout(onCerrar, reducir ? 0 : 180);
    return () => clearTimeout(espera);
  }, [cerrando, alto, onCerrar, reducir]);

  const asentar = (destino: number) => {
    const i = PUNTOS.findIndex((p) => Math.abs(p * disponible - destino) < 1);
    if (i >= 0) actual.current = i;
    haptics.ligero();
  };

  const arrastre = useMemo(() => Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onStart(() => {
      inicio.value = alto.value;
      runOnJS(marcar)();
    })
    .onUpdate((e) => {
      alto.value = Math.min(disponible * PUNTOS[2], Math.max(0, inicio.value - e.translationY));
    })
    .onEnd((e) => {
      const destino = elegirDestino(alto.value, e.velocityY, disponible);
      if (destino === 'cerrar') {
        alto.value = withTiming(0, { duration: reducir ? 0 : 180 });
        runOnJS(onCerrar)();
        return;
      }
      alto.value = reducir ? withTiming(destino, { duration: 0 }) : withSpring(destino, RESORTE);
      runOnJS(asentar)(destino);
    })
    .onFinalize(() => {
      runOnJS(soltar)();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [disponible, onCerrar, reducir]);

  const estilo = useAnimatedStyle(() => ({ height: alto.value }));

  const alternar = () => {
    if (arrastrando.current) return;
    actual.current = (actual.current + 1) % PUNTOS.length;
    mover(disponible * PUNTOS[actual.current]);
    haptics.seleccion();
  };

  return (
    <View style={s.area} onLayout={medir} pointerEvents="box-none" testID="agente-area">
      <Animated.View style={[s.hoja, estilo]} testID="agente-hoja">
        <GestureDetector gesture={arrastre} touchAction="none">
          <Animated.View>
            <Pressable
              onPress={alternar}
              style={s.zonaAsa}
              accessibilityRole="button"
              accessibilityLabel="Cambiar tamaño del panel"
              accessibilityHint="Arrastra para subir o bajar"
            >
              <View style={s.asa} />
            </Pressable>
          </Animated.View>
        </GestureDetector>
        {children}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  area: { flex: 1, justifyContent: 'flex-end' },
  hoja: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: AGENTE.hoja,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: AGENTE.borde,
  },
  zonaAsa: { height: 44, alignItems: 'center', justifyContent: 'center' },
  asa: { width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
});
