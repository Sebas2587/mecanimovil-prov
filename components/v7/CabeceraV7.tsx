import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

export function CabeceraV7({ titulo, onVolver, derecha, testID }: { titulo: string; onVolver: () => void; derecha?: React.ReactNode; testID?: string }) {
  return (
    <View style={s.cabecera}>
      <Pressable onPress={onVolver} style={s.icono} accessibilityRole="button" accessibilityLabel="Volver" testID={testID}>
        <ChevronLeft size={22} color={MINIMAL.tinta} />
      </Pressable>
      <TextoMinimal size={15} numberOfLines={2} color={MINIMAL.secundario} style={s.titulo}>{titulo}</TextoMinimal>
      <View style={s.derecha}>{derecha}</View>
    </View>
  );
}

const s = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  icono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C1F' },
  titulo: { flex: 1, textAlign: 'center' },
  derecha: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
});
