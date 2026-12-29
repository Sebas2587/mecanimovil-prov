import React, { useCallback, useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useReducedMotion } from 'react-native-reanimated';
import { haptics } from '@/utils/haptics';
import { MINIMAL } from './tokens';

export const ANCHO_ACCION_MINIMAL = 76;

type Fila = React.RefObject<SwipeableMethods | null>;
let filaAbierta: Fila | null = null;

/** En web, soltar el mouse tras arrastrar genera un clic: se descarta para que deslizar no abra nada. */
function useSinClicAlArrastrar(marco: React.RefObject<View | null>) {
  useEffect(() => {
    const nodo = marco.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !nodo?.addEventListener) return;
    let inicio: number | null = null;
    let arrastro = false;
    const bajar = (e: PointerEvent) => {
      inicio = e.clientX;
      arrastro = false;
    };
    const mover = (e: PointerEvent) => {
      if (inicio !== null && Math.abs(e.clientX - inicio) > 8) arrastro = true;
    };
    const soltar = () => {
      inicio = null;
    };
    const clic = (e: MouseEvent) => {
      if (arrastro && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      arrastro = false;
    };
    const eventos = [['pointerdown', bajar], ['pointermove', mover], ['pointerup', soltar], ['click', clic]] as const;
    eventos.forEach(([tipo, fn]) => nodo.addEventListener(tipo, fn as EventListener, true));
    return () => {
      eventos.forEach(([tipo, fn]) => nodo.removeEventListener(tipo, fn as EventListener, true));
    };
  }, [marco]);
}

/** Versión oscura de la fila deslizable: deslizar a la izquierda muestra las acciones. */
export function FilaDeslizableMinimal({ acciones, anchoAcciones, children, onCambioAbierto }: {
  acciones: (cerrar: () => void) => React.ReactNode;
  anchoAcciones: number;
  children: React.ReactNode;
  onCambioAbierto?: (abierto: boolean) => void;
}) {
  const ref = useRef<SwipeableMethods>(null);
  const reducir = useReducedMotion();
  const marco = useRef<View>(null);
  useSinClicAlArrastrar(marco);
  const cerrar = useCallback(() => ref.current?.close(), []);

  useEffect(() => () => {
    if (filaAbierta === ref) filaAbierta = null;
  }, []);

  return (
    <View ref={marco} style={s.tarjeta}>
      <Swipeable
        ref={ref}
        friction={1.4}
        rightThreshold={anchoAcciones / 4}
        dragOffsetFromRightEdge={12}
        overshootRight={false}
        animationOptions={reducir ? { overshootClamping: true, duration: 1 } : { damping: 24, stiffness: 240, mass: 0.8 }}
        containerStyle={s.marco}
        childrenContainerStyle={s.contenido}
        onSwipeableOpenStartDrag={() => {
          if (filaAbierta && filaAbierta !== ref) filaAbierta.current?.close();
        }}
        onSwipeableWillOpen={() => {
          if (filaAbierta && filaAbierta !== ref) filaAbierta.current?.close();
          filaAbierta = ref;
          onCambioAbierto?.(true);
          haptics.medio();
        }}
        onSwipeableWillClose={() => onCambioAbierto?.(false)}
        onSwipeableClose={() => {
          onCambioAbierto?.(false);
          if (filaAbierta === ref) filaAbierta = null;
        }}
        renderRightActions={() => (
          <View style={[s.acciones, { width: anchoAcciones }]}>{acciones(cerrar)}</View>
        )}
      >
        {children}
      </Swipeable>
    </View>
  );
}

const s = StyleSheet.create({
  tarjeta: {
    borderRadius: 22,
    backgroundColor: MINIMAL.tarjeta,
  },
  marco: { borderRadius: 22, overflow: 'hidden' },
  contenido: { backgroundColor: MINIMAL.tarjeta },
  acciones: { flexDirection: 'row' },
});
