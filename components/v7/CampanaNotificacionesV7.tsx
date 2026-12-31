import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react-native';
import { BotonIconoMinimal, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { useAuth } from '@/context/AuthContext';
import { useAlerts } from '@/context/AlertsContext';
import { listarNotificaciones, NOTIFICACIONES_V7_KEY } from '@/services/notificacionesV7Service';

/** Campana de las pantallas principales: abre el centro y muestra los no leídos. */
export function CampanaNotificacionesV7({ desde }: { desde: 'cotizaciones' | 'taller' | 'trabajos' | 'cuenta' }) {
  const { usuario } = useAuth();
  const { alertasNoLeidas } = useAlerts();
  const query = useQuery({
    queryKey: [NOTIFICACIONES_V7_KEY, usuario?.id ?? null],
    queryFn: listarNotificaciones,
    staleTime: 30_000,
    retry: 1,
  });
  const servidor = (query.data ?? []).filter((n) => !n.leida).length;
  const total = servidor + alertasNoLeidas;
  return (
    <View>
      <BotonIconoMinimal
        onPress={() => router.push({ pathname: '/notificaciones', params: { desde } } as never)}
        label={total > 0 ? `Notificaciones, ${total} sin leer` : 'Notificaciones'}
        testID={`v7-campana-${desde}`}
      >
        <Bell size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
      </BotonIconoMinimal>
      {total > 0 ? (
        <View style={s.contador} pointerEvents="none" testID="v7-campana-contador">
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
