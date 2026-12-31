import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { BotonIconoMinimal, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { useChats } from '@/context/ChatsContext';

/** Mensajes en el encabezado de Cotizaciones, con contador de no leídos. */
export function BotonMensajesV7() {
  const { totalMensajesNoLeidos } = useChats();
  const total = totalMensajesNoLeidos || 0;
  return (
    <View>
      <BotonIconoMinimal
        onPress={() => router.push('/(tabs)/chats' as never)}
        label={total > 0 ? `Mensajes, ${total} sin leer` : 'Mensajes'}
        testID="v7-mensajes-cotizaciones"
      >
        <MessageCircle size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
      </BotonIconoMinimal>
      {total > 0 ? (
        <View style={s.contador} pointerEvents="none" testID="v7-mensajes-contador">
          <TextoMinimal peso="semi" size={11} color={MINIMAL.sobreBlanco}>{total > 9 ? '9+' : String(total)}</TextoMinimal>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  contador: {
    position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: MINIMAL.blanco, alignItems: 'center', justifyContent: 'center',
  },
});
