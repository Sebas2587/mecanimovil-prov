import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Check, CheckCircle2, ExternalLink, FileText, ShieldAlert } from 'lucide-react-native';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { Transicion } from '@/design-system/motion/Transicion';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import { abrirUrlExterna, abrirWhatsapp } from '@/utils/agenteTaller/abrirExterno';
import { BloquesUiAgente } from '@/components/agente-taller/BloquesUiAgente';
import { TextoEnriquecido } from '@/components/agente-taller/TextoEnriquecido';
import type { Turno } from '@/utils/agenteTaller/tipos';

type Props = {
  turno: Turno;
  /** Solo el último turno ofrece respuestas rápidas y botones de aprobación. */
  activo: boolean;
  onElegir: (envia: string, confirmar?: string) => void;
};

const FF = TYPOGRAPHY.fontFamily;

export const TurnoVista = React.memo(function TurnoVista({ turno, activo, onElegir }: Props) {
  const r = turno.respuesta;
  const permiso = r?.permiso;
  const esConfirmado = Boolean(
    r?.titulo &&
      !permiso &&
      !r?.confirmacion &&
      /creado|actualizado|eliminad|anulad|cancelad|en línea|pausado|enviado|agendada|aceptada|anotado|verificad/i.test(r.titulo),
  );

  return (
    <View style={s.turno}>
      <View style={s.pedido}>
        <Text style={s.texto}>{turno.pedido}</Text>
      </View>
      {!r ? (
        <View style={s.paso} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={AGENTE.marca} />
          <Text style={s.tenue}>Razonando y consultando el taller…</Text>
        </View>
      ) : (
        <Transicion style={s.respuesta}>
          {r.pasos?.length ? (
            <View style={s.pasosBloque} accessibilityLabel="Pasos ejecutados por el agente">
              {r.pasos.map((paso, idx) => (
                <View key={`${paso}-${idx}`} style={s.paso}>
                  <Check size={12} color={AGENTE.tenue} />
                  <Text style={s.pasoTexto}>{paso}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {permiso ? (
            <View style={s.permisoCard} accessibilityLabel="Permiso requerido">
              <View style={s.permisoHeader}>
                <View style={s.permisoBadge}>
                  <ShieldAlert size={14} color={AGENTE.aviso} />
                  <Text style={s.permisoBadgeTexto}>Permiso requerido</Text>
                </View>
                {permiso.canal ? (
                  <Text style={s.permisoCanal} numberOfLines={1}>
                    {permiso.canal}
                  </Text>
                ) : null}
              </View>
              <Text style={s.permisoTitulo}>{permiso.titulo.replace(/^Permiso requerido:\s*/i, '')}</Text>
              {permiso.incluyeDocumento ? (
                <View style={s.docChip}>
                  <FileText size={13} color={AGENTE.marca} />
                  <Text style={s.docChipTexto}>Incluye cotización con link público y PDF</Text>
                </View>
              ) : null}
              <TextoEnriquecido texto={r.texto} oscuro />
              {permiso.detalles.length ? (
                <View style={s.permisoDetalles}>
                  {permiso.detalles.map((fila, i) => (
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
              {activo ? (
                <View style={s.opciones}>
                  <AnimatedPressable
                    style={s.confirmar}
                    onPress={() => onElegir('sí', permiso.token ?? r.confirmacion?.token)}
                    accessibilityRole="button"
                    accessibilityLabel={permiso.accionEtiqueta}
                  >
                    <Text style={s.confirmarTexto}>{permiso.accionEtiqueta}</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    style={s.opcion}
                    onPress={() => onElegir('Quiero ajustar algo antes de aprobarlo')}
                    accessibilityRole="button"
                    accessibilityLabel="Pedir cambios"
                  >
                    <Text style={s.opcionTexto}>Pedir cambios</Text>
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
            </View>
          ) : (
            <>
              {r.titulo ? (
                <View style={s.tituloFila}>
                  {esConfirmado ? <CheckCircle2 size={16} color="#34D399" /> : null}
                  <Text style={s.titulo}>{r.titulo}</Text>
                </View>
              ) : null}
              <TextoEnriquecido texto={r.texto} oscuro />
              <BloquesUiAgente bloques={r.bloquesUi} comprobante={r.comprobante} orquestacion={r.orquestacion} oscuro />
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
              {activo && r.confirmacion ? (
                <View style={s.opciones}>
                  <AnimatedPressable
                    style={s.confirmar}
                    onPress={() =>
                      onElegir(
                        r.confirmacion!.etiqueta.startsWith('Sí') ? 'sí' : r.confirmacion!.etiqueta,
                        r.confirmacion!.token,
                      )
                    }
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
            </>
          )}

          {r.siguiente ? <Text style={s.tenue}>{r.siguiente}</Text> : null}

          {r.whatsapp || r.linkPublico || r.pdfUrl ? (
            <View style={s.opciones}>
              {r.whatsapp ? (
                <AnimatedPressable
                  style={s.confirmar}
                  onPress={() => abrirWhatsapp(r.whatsapp!.telefono, r.whatsapp!.texto)}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir WhatsApp"
                >
                  <Text style={s.confirmarTexto}>Abrir WhatsApp</Text>
                </AnimatedPressable>
              ) : null}
              {r.linkPublico ? (
                <AnimatedPressable
                  style={s.opcion}
                  onPress={() => abrirUrlExterna(r.linkPublico!)}
                  accessibilityRole="link"
                  accessibilityLabel="Ver link"
                >
                  <View style={s.docBtnFila}>
                    <ExternalLink size={14} color={AGENTE.tinta} />
                    <Text style={s.opcionTexto}>Ver link</Text>
                  </View>
                </AnimatedPressable>
              ) : null}
              {r.pdfUrl ? (
                <AnimatedPressable
                  style={s.opcion}
                  onPress={() => abrirUrlExterna(r.pdfUrl!)}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir PDF"
                >
                  <View style={s.docBtnFila}>
                    <FileText size={14} color={AGENTE.tinta} />
                    <Text style={s.opcionTexto}>Abrir PDF</Text>
                  </View>
                </AnimatedPressable>
              ) : null}
            </View>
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
    alignSelf: 'flex-end',
    maxWidth: '88%',
    backgroundColor: AGENTE.elevadoAlto,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  respuesta: { gap: 8 },
  texto: { fontFamily: FF.sansRegular, fontSize: 15, lineHeight: 22, color: AGENTE.tinta },
  tenue: { flexShrink: 1, fontFamily: FF.sansRegular, fontSize: 13, lineHeight: 19, color: AGENTE.tenue },
  tituloFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  titulo: { fontFamily: FF.sansSemiBold, fontSize: 17, color: AGENTE.tinta },
  pasosBloque: {
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AGENTE.borde,
  },
  paso: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pasoTexto: { flexShrink: 1, fontFamily: FF.sansRegular, fontSize: 12, lineHeight: 17, color: AGENTE.tenue },
  permisoCard: {
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: AGENTE.elevado,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  permisoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  permisoBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  permisoBadgeTexto: { fontFamily: FF.sansSemiBold, fontSize: 12, color: AGENTE.aviso, textTransform: 'uppercase' },
  permisoCanal: { fontFamily: FF.sansMedium, fontSize: 12, color: AGENTE.tenue, flexShrink: 1 },
  permisoTitulo: { fontFamily: FF.sansSemiBold, fontSize: 16, color: AGENTE.tinta },
  permisoDetalles: {
    borderRadius: 12,
    backgroundColor: AGENTE.hoja,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AGENTE.borde,
    paddingHorizontal: 12,
  },
  tarjeta: {
    backgroundColor: AGENTE.elevado,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AGENTE.borde,
    paddingHorizontal: 14,
  },
  fila: { paddingVertical: 10, gap: 3 },
  separada: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: AGENTE.borde },
  filaCabeza: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  filaTitulo: { flex: 1, fontFamily: FF.sansMedium, fontSize: 14, color: AGENTE.tinta },
  filaMeta: { fontFamily: FF.sansSemiBold, fontSize: 13, color: AGENTE.tinta },
  enlace: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  enlaceTexto: { fontFamily: FF.sansSemiBold, fontSize: 14, color: AGENTE.marca },
  confirmar: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: AGENTE.marca,
  },
  confirmarTexto: { fontFamily: FF.sansSemiBold, fontSize: 14, color: '#FFFFFF' },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  opcion: {
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: AGENTE.borde,
    backgroundColor: AGENTE.elevadoAlto,
  },
  opcionTexto: { fontFamily: FF.sansMedium, fontSize: 14, color: AGENTE.tinta },
  docChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: AGENTE.hoja,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: AGENTE.borde,
  },
  docChipTexto: { fontFamily: FF.sansMedium, fontSize: 12, color: AGENTE.marca },
  docBtnFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
