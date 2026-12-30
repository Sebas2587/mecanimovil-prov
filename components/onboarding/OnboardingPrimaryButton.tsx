import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
};

export default function OnboardingPrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  loadingLabel,
}: Props) {
  const texto = loading ? (loadingLabel ?? label) : label;
  const bloqueado = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={bloqueado}
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: bloqueado, busy: loading }}
      style={({ pressed }) => [s.boton, bloqueado && s.apagado, pressed && s.presionado]}
    >
      {loading ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : null}
      <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>{texto}</TextoMinimal>
    </Pressable>
  );
}

const s = StyleSheet.create({
  boton: {
    width: '100%',
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
  },
  apagado: { opacity: 0.45 },
  presionado: { opacity: 0.78 },
});
