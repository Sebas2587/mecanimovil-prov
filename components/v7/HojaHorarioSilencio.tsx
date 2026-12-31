import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, ScrollView, PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

const HORAS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

function Selector({
  etiqueta,
  valor,
  onChange,
  testID,
}: {
  etiqueta: string;
  valor: string;
  onChange: (v: string) => void;
  testID: string;
}) {
  const opciones = HORAS.includes(valor) ? HORAS : [...HORAS, valor].sort();
  return (
    <View style={s.selector}>
      <TextoMinimal peso="medio" size={14} color={MINIMAL.apagado} style={{ marginBottom: 8 }}>{etiqueta}</TextoMinimal>
      <View style={s.horas}>
        {opciones.map((h) => {
          const activo = h === valor;
          return (
            <Pressable
              key={h}
              onPress={() => onChange(h)}
              style={[s.hora, activo && s.horaActiva]}
              accessibilityRole="radio"
              accessibilityState={{ selected: activo }}
              accessibilityLabel={`${etiqueta} ${h}`}
              testID={`${testID}-${h}`}
            >
              <TextoMinimal peso={activo ? 'semi' : 'medio'} size={15} color={activo ? MINIMAL.sobreBlanco : MINIMAL.filtro}>{h}</TextoMinimal>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Hoja inferior arrastrable: cierra al bajar o al tocar el fondo. */
export function HojaHorarioSilencio({
  visible,
  desde,
  hasta,
  onCerrar,
  onGuardar,
}: {
  visible: boolean;
  desde: string;
  hasta: string;
  onCerrar: () => void;
  onGuardar: (desde: string, hasta: string) => void;
}) {
  const [d, setD] = useState(desde);
  const [h, setH] = useState(hasta);
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setD(desde);
      setH(hasta);
      y.setValue(0);
    }
  }, [visible, desde, hasta, y]);

  const cerrar = () => {
    Animated.timing(y, { toValue: 600, duration: 180, useNativeDriver: true }).start(() => onCerrar());
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { if (g.dy > 0) y.setValue(g.dy); },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 90 || g.vy > 0.8) {
          Animated.timing(y, { toValue: 600, duration: 160, useNativeDriver: true }).start(() => onCerrarRef.current());
        } else {
          Animated.spring(y, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
        }
      },
    }),
  ).current;
  const onCerrarRef = useRef(onCerrar);
  onCerrarRef.current = onCerrar;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={s.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessibilityRole="button" accessibilityLabel="Cerrar" testID="v7-hoja-fondo" />
        <Animated.View style={[s.hoja, { transform: [{ translateY: y }] }]} testID="v7-hoja-silencio">
          <View {...pan.panHandlers} style={s.agarreZona}>
            <View style={s.agarre} />
          </View>
          <TextoMinimal peso="semi" size={22} accessibilityRole="header">Horario de silencio</TextoMinimal>
          <TextoMinimal size={14} color={MINIMAL.apagado} style={{ marginTop: 4, marginBottom: 16 }}>
            En este horario los avisos del teléfono se retrasan. Todos quedan guardados en el centro de notificaciones.
          </TextoMinimal>
          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <Selector etiqueta="Desde" valor={d} onChange={setD} testID="v7-desde" />
          <Selector etiqueta="Hasta" valor={h} onChange={setH} testID="v7-hasta" />
          </ScrollView>
          <Pressable
            onPress={() => onGuardar(d, h)}
            style={({ pressed }) => [s.boton, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel="Guardar horario"
            testID="v7-guardar-horario"
          >
            <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>Guardar horario</TextoMinimal>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  hoja: {
    backgroundColor: '#141416',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingBottom: 24,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  agarreZona: { alignItems: 'center', paddingVertical: 12, minHeight: 36 },
  agarre: { width: 40, height: 5, borderRadius: 3, backgroundColor: '#3A3A40' },
  selector: { marginBottom: 16 },
  horas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hora: {
    minWidth: 62, minHeight: 44, paddingHorizontal: 10, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F1F23',
  },
  horaActiva: { backgroundColor: MINIMAL.blanco },
  boton: {
    marginTop: 8, minHeight: 56, borderRadius: 28, backgroundColor: MINIMAL.blanco,
    alignItems: 'center', justifyContent: 'center',
  },
});
