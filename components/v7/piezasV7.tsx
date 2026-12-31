import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Switch,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ChevronLeft, ChevronRight, RefreshCw, WifiOff } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_FUENTE } from '@/components/minimal/tokens';

/** Encabezado v7: flecha atrás con el nombre de la pantalla de origen y título grande. */
export function EncabezadoV7({
  volver,
  onBack,
  titulo,
  accion,
  onAccion,
  accionDeshabilitada,
}: {
  volver: string;
  onBack: () => void;
  titulo: string;
  accion?: string;
  onAccion?: () => void;
  accionDeshabilitada?: boolean;
}) {
  return (
    <View>
      <View style={s.barra}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [s.volver, pressed && s.presionado]}
          accessibilityRole="button"
          accessibilityLabel={`Volver a ${volver}`}
          hitSlop={6}
          testID="v7-volver"
        >
          <ChevronLeft size={22} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
          <TextoMinimal size={16} color={MINIMAL.tintaSuave}>{volver}</TextoMinimal>
        </Pressable>
        {accion && onAccion ? (
          <Pressable
            onPress={onAccion}
            disabled={accionDeshabilitada}
            style={({ pressed }) => [s.accion, pressed && s.presionado, accionDeshabilitada && s.apagado]}
            accessibilityRole="button"
            accessibilityLabel={accion}
            accessibilityState={{ disabled: Boolean(accionDeshabilitada) }}
            testID="v7-accion-encabezado"
          >
            <TextoMinimal peso="medio" size={15} color={MINIMAL.tintaSuave}>{accion}</TextoMinimal>
          </Pressable>
        ) : null}
      </View>
      <TextoMinimal peso="semi" size={34} style={s.titulo} accessibilityRole="header">{titulo}</TextoMinimal>
    </View>
  );
}

export function SeccionV7({ titulo, children, style }: { titulo?: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.seccion, style]}>
      {titulo ? <TextoMinimal peso="medio" size={14} color={MINIMAL.apagado} style={s.seccionTitulo}>{titulo}</TextoMinimal> : null}
      <View style={s.grupo}>{children}</View>
    </View>
  );
}

export function FilaV7({
  Icono,
  titulo,
  detalle,
  onPress,
  derecha,
  ultima,
  testID,
  accessibilityLabel,
}: {
  Icono?: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  titulo: string;
  detalle?: string | null;
  onPress?: () => void;
  derecha?: React.ReactNode;
  ultima?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const contenido = (
    <>
      {Icono ? (
        <View style={s.iconoFila}>
          <Icono size={20} color={MINIMAL.tintaSuave} strokeWidth={1.7} />
        </View>
      ) : null}
      <View style={s.textos}>
        <TextoMinimal peso="medio" size={16}>{titulo}</TextoMinimal>
        {detalle ? <TextoMinimal size={14} color={MINIMAL.apagado} style={s.detalle}>{detalle}</TextoMinimal> : null}
      </View>
      {derecha !== undefined ? derecha : onPress ? <ChevronRight size={20} color={MINIMAL.apagado} strokeWidth={1.8} /> : null}
    </>
  );
  const estilo = [s.fila, !ultima && s.filaBorde];
  if (!onPress) {
    return <View style={estilo} testID={testID}>{contenido}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [estilo, pressed && s.presionado]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [titulo, detalle].filter(Boolean).join('. ')}
      testID={testID}
    >
      {contenido}
    </Pressable>
  );
}

export function InterruptorV7({
  valor,
  onChange,
  label,
  deshabilitado,
  testID,
}: {
  valor: boolean;
  onChange: (v: boolean) => void;
  label: string;
  deshabilitado?: boolean;
  testID?: string;
}) {
  return (
    <Switch
      value={valor}
      onValueChange={onChange}
      disabled={deshabilitado}
      accessibilityLabel={label}
      trackColor={{ false: '#3A3A40', true: '#F5F5F7' }}
      thumbColor={valor ? '#FFFFFF' : '#C7C7CC'}
      ios_backgroundColor="#3A3A40"
      // @ts-expect-error prop solo web: color del pulgar activo en react-native-web
      activeThumbColor="#FFFFFF"
      testID={testID}
    />
  );
}

function Bloque({ w, h, r = 8, style }: { w: number | string; h: number; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w as number, height: h, borderRadius: r, backgroundColor: '#252529' }, style]} />;
}

/** Esqueleto con la forma final: grupos de filas. Brillo sincronizado cada 1,6 s. */
export function EsqueletoFilasV7({ grupos = [1, 3, 3], testID }: { grupos?: number[]; testID?: string }) {
  const brillo = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(brillo, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(brillo, { toValue: 0.55, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [brillo]);
  return (
    <View testID={testID ?? 'v7-esqueleto'} accessibilityLabel="Cargando" accessibilityRole="progressbar">
      {grupos.map((filas, g) => (
        <View key={g} style={s.seccion}>
          <Animated.View style={{ opacity: brillo }}>
            <Bloque w={90} h={12} style={{ marginBottom: 10, marginLeft: 4 }} />
            <View style={s.grupo}>
              {Array.from({ length: filas }).map((_, i) => (
                <View key={i} style={[s.fila, i < filas - 1 && s.filaBorde]}>
                  <Bloque w={36} h={36} r={18} />
                  <View style={s.textos}>
                    <Bloque w="60%" h={14} />
                    <Bloque w="40%" h={11} style={{ marginTop: 8 }} />
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>
        </View>
      ))}
    </View>
  );
}

export function EstadoV7({
  tipo,
  titulo,
  detalle,
  accion,
  onAccion,
  Icono,
  testID,
}: {
  tipo: 'vacio' | 'error' | 'sin-conexion';
  titulo: string;
  detalle?: string;
  accion?: string;
  onAccion?: () => void;
  Icono?: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  testID?: string;
}) {
  const IconoFinal = Icono ?? (tipo === 'sin-conexion' ? WifiOff : tipo === 'error' ? RefreshCw : undefined);
  return (
    <View style={s.estado} testID={testID ?? `v7-estado-${tipo}`} accessibilityLiveRegion="polite">
      {IconoFinal ? (
        <View style={s.estadoIcono}>
          <IconoFinal size={24} color={MINIMAL.tintaSuave} strokeWidth={1.7} />
        </View>
      ) : null}
      <TextoMinimal peso="semi" size={18} style={s.centrado}>{titulo}</TextoMinimal>
      {detalle ? <TextoMinimal size={15} color={MINIMAL.apagado} style={[s.centrado, { marginTop: 6 }]}>{detalle}</TextoMinimal> : null}
      {accion && onAccion ? (
        <Pressable
          onPress={onAccion}
          style={({ pressed }) => [s.botonEstado, pressed && s.presionado]}
          accessibilityRole="button"
          accessibilityLabel={accion}
        >
          <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>{accion}</TextoMinimal>
        </Pressable>
      ) : null}
    </View>
  );
}

export function AvisoSinConexionV7({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <View style={s.sinConexion} accessibilityLiveRegion="polite" testID="v7-sin-conexion">
      <WifiOff size={16} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
      <TextoMinimal size={14} color={MINIMAL.tintaSuave} style={{ flexShrink: 1 }}>
        Sin conexión. Te mostramos lo último guardado.
      </TextoMinimal>
    </View>
  );
}

export function GuardandoV7({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <ActivityIndicator size="small" color={MINIMAL.apagado} />;
}

export const v7Styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  contenido: { paddingHorizontal: 20, paddingBottom: 48, width: '100%', maxWidth: 640, alignSelf: 'center' },
  fuente: { fontFamily: MINIMAL_FUENTE.regular },
});

const s = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, marginHorizontal: -8 },
  volver: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingRight: 12, gap: 2 },
  accion: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  apagado: { opacity: 0.4 },
  presionado: { opacity: 0.6 },
  titulo: { marginTop: 4, marginBottom: 20, letterSpacing: -0.6 },
  seccion: { marginBottom: 24 },
  seccionTitulo: { marginBottom: 8, marginLeft: 4 },
  grupo: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: MINIMAL.borde,
    overflow: 'hidden',
  },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, gap: 14 },
  filaBorde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.07)' },
  iconoFila: { width: 28, alignItems: 'center' },
  textos: { flex: 1, minWidth: 0 },
  detalle: { marginTop: 2 },
  estado: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 16 },
  estadoIcono: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: MINIMAL.tarjeta,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  centrado: { textAlign: 'center' },
  botonEstado: {
    marginTop: 20, minHeight: 48, paddingHorizontal: 24, borderRadius: 24,
    backgroundColor: MINIMAL.blanco, alignItems: 'center', justifyContent: 'center',
  },
  sinConexion: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14,
    backgroundColor: MINIMAL.tarjeta, marginBottom: 16,
  },
});
