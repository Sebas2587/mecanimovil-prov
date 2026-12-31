import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export const ESQUELETO_BASE = '#252529';
export const ESQUELETO_BRILLO = '#303035';
export const ESQUELETO_CICLO_MS = 1600;

/** Reloj único: todos los bloques brillan sincronizados. */
const reloj = new Animated.Value(0);
let animacion: Animated.CompositeAnimation | null = null;
let suscriptores = 0;

function usarReloj() {
  const [reducir, setReducir] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { if (vivo) setReducir(Boolean(v)); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => setReducir(Boolean(v)));
    return () => { vivo = false; sub?.remove?.(); };
  }, []);
  useEffect(() => {
    if (reducir) return;
    suscriptores += 1;
    if (!animacion) {
      reloj.setValue(0);
      animacion = Animated.loop(Animated.timing(reloj, { toValue: 1, duration: ESQUELETO_CICLO_MS, easing: Easing.linear, useNativeDriver: true }));
      animacion.start();
    }
    return () => {
      suscriptores -= 1;
      if (suscriptores <= 0) {
        animacion?.stop();
        animacion = null;
        suscriptores = 0;
      }
    };
  }, [reducir]);
  return reducir ? null : reloj;
}

const RelojCtx = createContext<Animated.Value | null | undefined>(undefined);

export function Esqueleto({ children, style, testID, etiqueta = 'Cargando' }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string; etiqueta?: string }) {
  const valor = usarReloj();
  return (
    <RelojCtx.Provider value={valor}>
      <View style={style} testID={testID ?? 'esqueleto'} accessibilityRole="progressbar" accessibilityLabel={etiqueta} accessibilityLiveRegion="polite">
        {children}
      </View>
    </RelojCtx.Provider>
  );
}

export function BloqueEsqueleto({
  w = '100%', h = 14, r = 6, style, testID,
}: { w?: DimensionValue; h?: number; r?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const ctx = useContext(RelojCtx);
  const propio = usarReloj();
  const valor = ctx === undefined ? propio : ctx;
  const [ancho, setAncho] = useState(0);
  const translateX = valor ? valor.interpolate({ inputRange: [0, 1], outputRange: [-ancho, ancho] }) : 0;
  return (
    <View
      onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)}
      style={[{ width: w, height: h, borderRadius: r, backgroundColor: ESQUELETO_BASE, overflow: 'hidden' }, style]}
      testID={testID}
    >
      {valor && ancho > 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
          <LinearGradient
            colors={[ESQUELETO_BASE, ESQUELETO_BRILLO, ESQUELETO_BASE]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}
