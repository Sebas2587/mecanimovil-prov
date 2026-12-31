import React, { useEffect, useRef } from 'react';
import { Animated, Modal, PanResponder, Pressable, StyleSheet, View } from 'react-native';

/** Hoja inferior v7 que se cierra arrastrando hacia abajo. */
export function HojaArrastrable({ visible, onCerrar, children, testID }: { visible: boolean; onCerrar: () => void; children: React.ReactNode; testID?: string }) {
  const y = useRef(new Animated.Value(0)).current;
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;
  useEffect(() => { if (visible) y.setValue(0); }, [visible, y]);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { if (g.dy > 0) y.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) {
          Animated.timing(y, { toValue: 700, duration: 160, useNativeDriver: true }).start(() => cerrarRef.current());
        } else {
          Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
    }),
  ).current;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={s.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar" />
        <Animated.View style={[s.hoja, { transform: [{ translateY: y }] }]} testID={testID}>
          <View {...pan.panHandlers} style={s.agarreZona}>
            <View style={s.agarre} />
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  hoja: { backgroundColor: '#161618', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: 28, gap: 14, maxHeight: '92%' },
  agarreZona: { alignItems: 'center', paddingVertical: 10 },
  agarre: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#4A4A50' },
});
