import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import type { ProgresoBusquedaWeb } from '@/services/cotizacionCanalService';

function PulsoBloque({
  width,
  height,
  radius = 8,
  style,
}: {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: ViewStyle;
}) {
  const reducir = useReducedMotion();
  const op = useSharedValue(reducir ? 0.55 : 0.35);

  useEffect(() => {
    if (reducir) {
      op.set(0.55);
      return;
    }
    // Algunos entornos de prueba simulan reanimated de forma parcial; el pulso
    // es decorativo y nunca debe impedir que se dibuje la pantalla.
    if (
      typeof withRepeat !== 'function' ||
      typeof withSequence !== 'function' ||
      typeof withTiming !== 'function'
    ) {
      op.set(0.55);
      return;
    }
    const curva =
      typeof Easing?.inOut === 'function' && typeof Easing?.ease === 'function'
        ? Easing.inOut(Easing.ease)
        : typeof Easing?.out === 'function' && typeof Easing?.cubic === 'function'
          ? Easing.out(Easing.cubic)
          : undefined;
    const opciones = curva ? { duration: 760, easing: curva } : { duration: 760 };
    op.set(
      withRepeat(
        withSequence(withTiming(0.85, opciones), withTiming(0.35, opciones)),
        -1,
        false,
      ),
    );
  }, [op, reducir]);

  const anim = useAnimatedStyle(() => ({
    opacity: op.value,
  }));

  return (
    <Animated.View
      style={[
        styles.bloque,
        { height, borderRadius: radius, ...(width !== undefined ? { width } : {}) },
        anim,
        style,
      ]}
    />
  );
}

export function CotizadorSkeletonMinimal({
  pedidoTexto,
  etapaTexto,
  progreso,
  cancelando,
  onCancelar,
}: {
  pedidoTexto?: string;
  etapaTexto: string;
  progreso?: ProgresoBusquedaWeb | null;
  cancelando?: boolean;
  onCancelar?: () => void;
}) {
  const lineasReales = (progreso?.lineas || []).filter((l) => l.nombre);

  return (
    <View style={styles.wrap} testID="cotizador-minimal-generando" accessibilityLiveRegion="polite">
      {pedidoTexto ? (
        <View style={styles.burbujaPedido}>
          <TextoMinimal size={15} color={MINIMAL.tinta}>
            {pedidoTexto}
          </TextoMinimal>
        </View>
      ) : null}

      {/* Estado real de avance */}
      <View style={styles.estadoRow}>
        <View style={styles.punto} />
        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario} style={styles.flex}>
          {etapaTexto}
        </TextoMinimal>
      </View>

      {/* Progreso real por ítem cuando el backend reporta líneas */}
      {lineasReales.length > 0 ? (
        <View style={styles.progresoCard}>
          {lineasReales.map((lin, idx) => (
            <View key={`${lin.nombre}-${idx}`} style={styles.progresoRow}>
              <TextoMinimal size={13} color={MINIMAL.tinta} style={styles.flex} numberOfLines={1}>
                {lin.nombre}
              </TextoMinimal>
              <TextoMinimal
                size={12}
                color={
                  lin.estado === 'ok'
                    ? '#7AD89E'
                    : lin.estado === 'sin_precio'
                      ? '#E2C27A'
                      : MINIMAL.apagado
                }
              >
                {lin.estado === 'ok'
                  ? lin.fuente || 'Encontrado'
                  : lin.estado === 'sin_precio'
                    ? 'Sin precio en tienda'
                    : 'Buscando…'}
              </TextoMinimal>
            </View>
          ))}
        </View>
      ) : null}

      {/* Skeleton con la forma real de la cotización */}
      <View style={styles.tituloWrap}>
        <PulsoBloque width="68%" height={26} radius={8} />
        <PulsoBloque width="46%" height={14} radius={6} />
      </View>

      {/* Tarjeta de explicación */}
      <View style={styles.card}>
        <PulsoBloque width="38%" height={12} radius={6} />
        <PulsoBloque width="94%" height={14} radius={6} />
        <PulsoBloque width="76%" height={14} radius={6} />
      </View>

      {/* Tarjeta Mano de obra */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <PulsoBloque width="34%" height={13} radius={6} />
          <PulsoBloque width={74} height={15} radius={6} />
        </View>
        <View style={styles.rowBetween}>
          <PulsoBloque width="58%" height={16} radius={6} />
          <PulsoBloque width={66} height={16} radius={6} />
        </View>
      </View>

      {/* Tarjeta Repuestos */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <PulsoBloque width="30%" height={13} radius={6} />
          <PulsoBloque width={82} height={15} radius={6} />
        </View>
        <View style={styles.repSkeletonRow}>
          <View style={styles.repLeft}>
            <PulsoBloque width="72%" height={16} radius={6} />
            <PulsoBloque width="44%" height={12} radius={6} />
          </View>
          <PulsoBloque width={72} height={16} radius={6} />
        </View>
        <View style={styles.repSkeletonRow}>
          <View style={styles.repLeft}>
            <PulsoBloque width="62%" height={16} radius={6} />
            <PulsoBloque width="38%" height={12} radius={6} />
          </View>
          <PulsoBloque width={64} height={16} radius={6} />
        </View>
      </View>

      {/* Total skeleton */}
      <View style={[styles.card, styles.rowBetween]}>
        <PulsoBloque width="28%" height={18} radius={6} />
        <PulsoBloque width={96} height={24} radius={8} />
      </View>

      {onCancelar ? (
        <Pressable
          onPress={onCancelar}
          disabled={cancelando}
          style={styles.cancelBtn}
          accessibilityRole="button"
          accessibilityLabel="Cancelar búsqueda"
          testID="cotizador-minimal-cancelar-busqueda"
        >
          <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue}>
            {cancelando ? 'Cancelando…' : 'Cancelar'}
          </TextoMinimal>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Skeleton compacto para carga de patente, hoja rápida o vista previa. */
export function BloqueSkeletonMinimal({
  lineas = 3,
  etiqueta,
}: {
  lineas?: number;
  etiqueta?: string;
}) {
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      {etiqueta ? (
        <View style={styles.estadoRow}>
          <View style={styles.punto} />
          <TextoMinimal size={13} color={MINIMAL.tenue}>
            {etiqueta}
          </TextoMinimal>
        </View>
      ) : null}
      {Array.from({ length: lineas }).map((_, idx) => (
        <PulsoBloque
          key={idx}
          width={idx === 0 ? '62%' : idx === lineas - 1 ? '44%' : '88%'}
          height={idx === 0 ? 18 : 14}
          radius={6}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
    paddingTop: 8,
  },
  flex: {
    flex: 1,
  },
  burbujaPedido: {
    alignSelf: 'flex-end',
    maxWidth: '88%',
    backgroundColor: MINIMAL.elevado,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  estadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MINIMAL.tinta,
  },
  progresoCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 12,
    gap: 8,
  },
  progresoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  tituloWrap: {
    gap: 8,
    paddingVertical: 4,
  },
  card: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  repSkeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  repLeft: {
    flex: 1,
    gap: 6,
  },
  bloque: {
    backgroundColor: '#222226',
  },
  cancelBtn: {
    minHeight: 44,
    alignSelf: 'center',
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
