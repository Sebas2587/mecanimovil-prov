import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, CircleAlert } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { useAlerts } from '@/context/AlertsContext';
import { useAuth } from '@/context/AuthContext';

/** Alertas de configuración del taller que antes aparecían en el centro de notificaciones. */
export function useAlertasConfiguracion() {
  const { alertasVisibles } = useAlerts();
  const { esMecanicoEquipo } = useAuth();
  if (esMecanicoEquipo) return [];
  return alertasVisibles.filter((a) => a.tipo !== 'mensaje_entrante' && a.tipo !== 'orden_asignada_mecanico');
}

/** Tarjeta «Completa tu taller» en Cuenta. */
export function CompletaTuTallerV7() {
  const alertas = useAlertasConfiguracion();
  if (alertas.length === 0) return null;
  return (
    <View style={s.tarjeta} testID="v7-completa-taller">
      <TextoMinimal peso="semi" size={17} accessibilityRole="header">Completa tu taller</TextoMinimal>
      <TextoMinimal size={14} color={MINIMAL.apagado} style={{ marginTop: 2, marginBottom: 6 }}>
        {alertas.length === 1 ? 'Hay 1 punto pendiente.' : `Hay ${alertas.length} puntos pendientes.`}
      </TextoMinimal>
      {alertas.map((a, i) => (
        <Pressable
          key={a.id}
          onPress={a.accion?.ruta ? () => router.push(a.accion!.ruta as never) : undefined}
          disabled={!a.accion?.ruta}
          style={({ pressed }) => [s.fila, i < alertas.length - 1 && s.borde, pressed && { opacity: 0.7 }]}
          accessibilityRole={a.accion?.ruta ? 'button' : undefined}
          accessibilityLabel={`${a.titulo}. ${a.mensaje}`}
          testID={`v7-completa-${a.tipo}`}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <TextoMinimal peso="medio" size={15}>{a.titulo}</TextoMinimal>
            <TextoMinimal size={13} color={MINIMAL.apagado} numberOfLines={2}>{a.mensaje}</TextoMinimal>
          </View>
          {a.accion?.ruta ? <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.8} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

/** Línea discreta arriba en Cotizaciones si algo impide cobrar (Mercado Pago). */
export function AvisoCobroPendienteV7() {
  const alertas = useAlertasConfiguracion();
  const { rolTaller } = useAuth();
  const mp = alertas.find((a) => a.tipo === 'mercado_pago_no_configurado');
  // Mercado Pago es solo del dueño.
  if (!mp || rolTaller !== 'mandante') return null;
  return (
    <Pressable
      onPress={() => router.push('/configuracion-mercadopago' as never)}
      style={({ pressed }) => [s.linea, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel="Mercado Pago no está conectado. Conéctalo para cobrar en línea."
      testID="v7-aviso-cobro"
    >
      <CircleAlert size={16} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
      <TextoMinimal size={14} color={MINIMAL.tintaSuave} style={{ flex: 1 }}>
        Mercado Pago no está conectado: no podrás cobrar en línea.
      </TextoMinimal>
      <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tarjeta: {
    marginHorizontal: 20, marginTop: 16, padding: 16, borderRadius: 20,
    backgroundColor: MINIMAL.tarjeta, borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde,
    width: '100%', maxWidth: 600, alignSelf: 'center',
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8 },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.07)' },
  linea: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 14, backgroundColor: MINIMAL.tarjeta, marginTop: 10,
  },
});
