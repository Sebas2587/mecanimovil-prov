import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

/** Tras 10 s de carga: avisa y permite reintentar. No se usa en cobros. */
export function AvisoTardando({ visible, onReintentar, testID }: { visible: boolean; onReintentar: () => void; testID?: string }) {
  if (!visible) return null;
  return (
    <View style={s.caja} accessibilityLiveRegion="polite" testID={testID ?? 'aviso-tardando'}>
      <Clock size={18} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
      <TextoMinimal size={14} color={MINIMAL.tintaSuave} style={s.texto}>
        Está tardando más de lo normal.
      </TextoMinimal>
      <Pressable onPress={onReintentar} style={s.boton} accessibilityRole="button" accessibilityLabel="Reintentar" testID="aviso-tardando-reintentar">
        <TextoMinimal peso="semi" size={14} color={MINIMAL.tinta}>Reintentar</TextoMinimal>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  caja: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingLeft: 14, paddingRight: 6,
    minHeight: 52, borderRadius: 16, backgroundColor: MINIMAL.tarjeta,
    borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde,
  },
  texto: { flex: 1 },
  boton: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' },
});
