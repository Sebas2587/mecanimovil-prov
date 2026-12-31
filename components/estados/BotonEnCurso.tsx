import React, { useRef } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

/** Botón principal de 56 px. En curso muestra el indicador, se desactiva y no permite doble envío. */
export function BotonEnCurso({
  titulo, tituloEnCurso, enCurso = false, deshabilitado = false, onPress, variante = 'principal', style, testID,
}: {
  titulo: string;
  tituloEnCurso?: string;
  enCurso?: boolean;
  deshabilitado?: boolean;
  onPress: () => void;
  variante?: 'principal' | 'secundario';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const ultimo = useRef(0);
  const bloqueado = enCurso || deshabilitado;
  const principal = variante === 'principal';
  const color = principal ? MINIMAL.sobreBlanco : MINIMAL.tinta;
  const manejar = () => {
    const ahora = Date.now();
    if (bloqueado || ahora - ultimo.current < 600) return;
    ultimo.current = ahora;
    onPress();
  };
  return (
    <Pressable
      onPress={manejar}
      disabled={bloqueado}
      style={({ pressed }) => [
        s.boton,
        principal ? s.principal : s.secundario,
        deshabilitado && !enCurso && s.apagado,
        pressed && !bloqueado && { opacity: 0.85 },
        style,
      ]}
      accessibilityRole="button"
      accessibilityLabel={enCurso ? (tituloEnCurso ?? titulo) : titulo}
      accessibilityState={{ disabled: bloqueado, busy: enCurso }}
      testID={testID}
    >
      <View style={s.fila}>
        {enCurso ? <ActivityIndicator size="small" color={color} testID={testID ? testID + '-indicador' : 'boton-indicador'} /> : null}
        <TextoMinimal peso="semi" size={17} color={color}>{enCurso ? (tituloEnCurso ?? titulo) : titulo}</TextoMinimal>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  boton: { minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  principal: { backgroundColor: MINIMAL.blanco },
  secundario: { backgroundColor: MINIMAL.accionSecundaria },
  apagado: { opacity: 0.45 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
