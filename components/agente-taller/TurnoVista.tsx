import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { Transicion } from '@/design-system/motion/Transicion';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import type { Turno } from '@/utils/agenteTaller/tipos';

type Props = {
  turno: Turno;
  /** Solo el último turno ofrece respuestas rápidas. */
  activo: boolean;
  onElegir: (envia: string, confirmar?: string) => void;
};

const FF = TYPOGRAPHY.fontFamily;

export const TurnoVista = React.memo(function TurnoVista({ turno, activo, onElegir }: Props) {
  const r = turno.respuesta;
  return (
    <View style={s.turno}>
      <View style={s.pedido}>
        <Text style={s.texto}>{turno.pedido}</Text>
      </View>
      {!r ? (
        <View style={s.paso} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={AGENTE.marca} />
          <Text style={s.tenue}>Razonando tu pedido…</Text>
        </View>
      ) : (
        <Transicion style={s.respuesta}>
          {r.pasos?.map((paso) => (
            <View key={paso} style={s.paso}>
              <Check size={13} color={AGENTE.tenue} />
              <Text style={s.tenue}>{paso}</Text>
            </View>
          ))}
          {r.titulo ? <Text style={s.titulo}>{r.titulo}</Text> : null}
          <Text style={s.texto} accessibilityLiveRegion="polite">{r.texto}</Text>
          {r.filas?.length ? (
            <View style={s.tarjeta}>
              {r.filas.map((fila, i) => (
                <View key={`${fila.titulo}-${i}`} style={[s.fila, i > 0 && s.separada]}>
                  <View style={s.filaCabeza}>
                    <Text style={s.filaTitulo}>{fila.titulo}</Text>
                    {fila.meta ? <Text style={s.filaMeta}>{fila.meta}</Text> : null}
                  </View>
                  {fila.detalle ? <Text style={s.tenue}>{fila.detalle}</Text> : null}
                </View>
              ))}
            </View>
          ) : null}
          {r.siguiente ? <Text style={s.tenue}>{r.siguiente}</Text> : null}
          {activo && r.confirmacion ? (
            <View style={s.opciones}>
              <AnimatedPressable
                style={s.confirmar}
                onPress={() => onElegir(r.confirmacion!.etiqueta.startsWith('Sí') ? 'sí' : r.confirmacion!.etiqueta, r.confirmacion!.token)}
                accessibilityRole="button"
                accessibilityLabel={r.confirmacion.etiqueta}
              >
                <Text style={s.confirmarTexto}>{r.confirmacion.etiqueta}</Text>
              </AnimatedPressable>
              <AnimatedPressable
                style={s.opcion}
                onPress={() => onElegir('no')}
                accessibilityRole="button"
                accessibilityLabel="Cancelar"
              >
                <Text style={s.opcionTexto}>Cancelar</Text>
              </AnimatedPressable>
            </View>
          ) : null}
          {activo && r.whatsapp ? (
            <AnimatedPressable
              style={s.confirmar}
              onPress={() => void Linking.openURL(
                `https://wa.me/${r.whatsapp!.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(r.whatsapp!.texto)}`,
              )}
              accessibilityRole="link"
              accessibilityLabel="Abrir WhatsApp"
            >
              <Text style={s.confirmarTexto}>Abrir WhatsApp</Text>
            </AnimatedPressable>
          ) : null}
          {r.enlace ? (
            <AnimatedPressable
              style={s.enlace}
              onPress={() => router.push(r.enlace!.ruta as never)}
              accessibilityRole="button"
              accessibilityLabel={r.enlace.etiqueta}
            >
              <Text style={s.enlaceTexto}>{r.enlace.etiqueta}</Text>
            </AnimatedPressable>
          ) : null}
          {activo && r.opciones?.length ? (
            <View style={s.opciones}>
              {r.opciones.map((o) => (
                <AnimatedPressable
                  key={`${o.etiqueta}-${o.envia}`}
                  style={s.opcion}
                  onPress={() => onElegir(o.envia)}
                  accessibilityRole="button"
                  accessibilityLabel={o.etiqueta}
                >
                  <Text style={s.opcionTexto}>{o.etiqueta}</Text>
                </AnimatedPressable>
              ))}
            </View>
          ) : null}
        </Transicion>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  turno: { gap: 10 },
  pedido: {
    alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: AGENTE.elevadoAlto,
    borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10,
  },
  respuesta: { gap: 8 },
  texto: { fontFamily: FF.sansRegular, fontSize: 15, lineHeight: 22, color: AGENTE.tinta },
  tenue: { flexShrink: 1, fontFamily: FF.sansRegular, fontSize: 13, lineHeight: 19, color: AGENTE.tenue },
  titulo: { fontFamily: FF.sansSemiBold, fontSize: 17, color: AGENTE.tinta },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tarjeta: {
    backgroundColor: AGENTE.elevado, borderRadius: 16, borderWidth: 1, borderColor: AGENTE.borde, paddingHorizontal: 14,
  },
  fila: { paddingVertical: 10, gap: 3 },
  separada: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: AGENTE.borde },
  filaCabeza: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  filaTitulo: { flex: 1, fontFamily: FF.sansMedium, fontSize: 15, color: AGENTE.tinta },
  filaMeta: { fontFamily: FF.sansSemiBold, fontSize: 14, color: AGENTE.tinta },
  aviso: { fontFamily: FF.sansRegular, fontSize: 13, lineHeight: 19, color: AGENTE.aviso },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  enlaceTexto: { fontFamily: FF.sansSemiBold, fontSize: 14, color: AGENTE.marca },
  confirmar: {
    minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22,
    backgroundColor: AGENTE.marca,
  },
  confirmarTexto: { fontFamily: FF.sansSemiBold, fontSize: 14, color: '#FFFFFF' },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  opcion: {
    minHeight: 44, maxWidth: '100%', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 22, borderWidth: 1, borderColor: AGENTE.borde, backgroundColor: AGENTE.elevado,
  },
  opcionTexto: { fontFamily: FF.sansMedium, fontSize: 14, color: AGENTE.tinta },
});
