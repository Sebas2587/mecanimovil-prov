import React, { useCallback, useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useReducedMotion } from 'react-native-reanimated';
import { haptics } from '@/utils/haptics';
import { HOY, RADIO, TARJETA } from './estilos';

export const ANCHO_ACCION = 88;

/**
 * Solo una fila abierta a la vez. Se compara el ref de cada fila, que es estable:
 * el objeto de métodos de Swipeable se recrea y haría que una fila se cerrara a sí misma.
 */
type Fila = React.RefObject<SwipeableMethods | null>;
let filaAbierta: Fila | null = null;

function cerrarOtra(propia: Fila) {
  if (filaAbierta && filaAbierta !== propia) filaAbierta.current?.close();
}

/**
 * En web, soltar el mouse tras arrastrar genera un clic sobre el botón donde empezó el gesto.
 * Se descarta en fase de captura para que deslizar nunca dispare una acción.
 */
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
      // detail 0 es teclado o lector de pantalla: siempre pasa.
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

/** Deslizar a la izquierda muestra las acciones; la velocidad del gesto también la abre. */
export function FilaDeslizable({ acciones, anchoAcciones, children }: {
  acciones: (cerrar: () => void) => React.ReactNode;
  anchoAcciones: number;
  children: React.ReactNode;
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
    <View ref={marco} style={TARJETA}>
      <Swipeable
        ref={ref}
        friction={1.4}
        rightThreshold={anchoAcciones / 4}
        dragOffsetFromRightEdge={12}
        overshootRight={false}
        animationOptions={reducir ? { overshootClamping: true, duration: 1 } : { damping: 24, stiffness: 240, mass: 0.8 }}
        containerStyle={s.marco}
        childrenContainerStyle={s.contenido}
        onSwipeableOpenStartDrag={() => cerrarOtra(ref)}
        onSwipeableWillOpen={() => {
          cerrarOtra(ref);
          filaAbierta = ref;
          haptics.medio();
        }}
        onSwipeableClose={() => {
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
  // El recorte va dentro para no comerse la sombra de la tarjeta.
  marco: { borderRadius: RADIO - 1, overflow: 'hidden' },
  contenido: { backgroundColor: HOY.papel },
  acciones: { flexDirection: 'row' },
});
