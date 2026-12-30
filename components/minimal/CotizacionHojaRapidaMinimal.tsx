import React, { useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarCheck,
  Check,
  FileText,
  MessageCircle,
  Phone,
  Trash2,
  X,
} from 'lucide-react-native';
import { useSheetDismissGesture } from '@/app/design-system/components/useSheetDismissGesture';
import {
  BotonIconoMinimal,
  EstadoPildora,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { useVerMontos } from '@/hooks/useVerMontos';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  estadoCotizacionVista,
  lineasDesgloseCotizacion,
  textoParcialCotizacion,
  textoTotalCobradoAlCliente,
} from '@/utils/cotizacionPresentacion';
import { eventosSeguimientoDetalle } from '@/utils/detalleCotizacionMinimal';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import {
  estadoSeguimiento,
  patenteSeguimiento,
  vehiculoSeguimiento,
} from '@/utils/seguimientoCotizacion';

export interface CotizacionHojaRapidaMinimalProps {
  visible: boolean;
  cotizacion: CotizacionCanal | undefined;
  busy: boolean;
  puedeEliminar: boolean;
  onClose: () => void;
  onLlamar: () => void;
  onWhatsApp: () => void;
  onAbrirChat: () => void;
  onAbrirDocumento: () => void;
  onAceptar: () => void;
  onRechazar: () => void;
  onAgendar: () => void;
  onEliminar: () => void;
}

export function CotizacionHojaRapidaMinimal({
  visible,
  cotizacion,
  busy,
  puedeEliminar,
  onClose,
  onLlamar,
  onWhatsApp,
  onAbrirChat,
  onAbrirDocumento,
  onAceptar,
  onRechazar,
  onAgendar,
  onEliminar,
}: CotizacionHojaRapidaMinimalProps) {
  const interCargada = useFuenteMinimal();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancha = width >= 720;
  const verMontos = useVerMontos();
  const { translateY, panHandlers, reset } = useSheetDismissGesture(onClose);

  useEffect(() => {
    if (visible) reset();
  }, [visible, reset]);

  const estadoVista = cotizacion ? estadoCotizacionVista(cotizacion) : null;
  const badge = useMemo(
    () => (cotizacion ? estadoSeguimiento(cotizacion, false) : null),
    [cotizacion],
  );
  const lineas = useMemo(
    () => (cotizacion ? lineasDesgloseCotizacion(cotizacion) : []),
    [cotizacion],
  );
  const eventos = useMemo(
    () => (cotizacion ? eventosSeguimientoDetalle(cotizacion) : []),
    [cotizacion],
  );

  if (!visible) return null;

  const patente = cotizacion ? patenteSeguimiento(cotizacion.vehiculo_patente) : '';
  const vehiculo = cotizacion ? vehiculoSeguimiento(cotizacion) : '';
  const cliente = cotizacion?.cliente_nombre?.trim() || 'Cliente';
  const parcialTexto = cotizacion ? textoParcialCotizacion(cotizacion) : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={ancha ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <FuenteMinimalContext.Provider value={interCargada}>
        <View style={[styles.overlay, ancha && styles.overlayDesktop]} testID="cotizacion-hoja-rapida-minimal">
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Cerrar detalle rápido"
          />
          <Animated.View
            collapsable={false}
            style={[
              styles.sheet,
              ancha && styles.sheetDesktop,
              {
                paddingBottom: ancha ? 24 : Math.max(insets.bottom, 22),
                transform: [{ translateY }],
              },
            ]}
            {...panHandlers}
          >
            <View style={styles.grab} />

            {!cotizacion || !estadoVista ? (
              <View style={styles.loading}>
                <ActivityIndicator color={MINIMAL.tinta} />
              </View>
            ) : (
              <>
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollContent}
                >
                  <View style={styles.topRow}>
                    <PlacaPatente texto={patente} />
                    {badge ? <EstadoPildora etiqueta={badge.etiqueta} tono={badge.tono} /> : null}
                  </View>

                  <TextoMinimal peso="semi" size={24} style={styles.titulo} numberOfLines={2}>
                    {cotizacion.servicio_nombre?.trim() || 'Servicio'}
                  </TextoMinimal>
                  <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.sub}>
                    {vehiculo} · {cliente}
                  </TextoMinimal>

                  {/* Contacto rápido */}
                  <View style={styles.contactoRow}>
                    <BotonIconoMinimal
                      onPress={onLlamar}
                      label="Llamar al cliente"
                      style={!cotizacion.cliente_telefono ? styles.iconOff : undefined}
                    >
                      <Phone size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    </BotonIconoMinimal>
                    <BotonIconoMinimal
                      onPress={onWhatsApp}
                      label="Enviar por WhatsApp"
                      style={!cotizacion.cliente_telefono ? styles.iconOff : undefined}
                    >
                      <MessageCircle size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    </BotonIconoMinimal>
                    {cotizacion.conversation ? (
                      <Pressable
                        onPress={onAbrirChat}
                        style={styles.chatChip}
                        accessibilityRole="button"
                        accessibilityLabel="Abrir chat"
                      >
                        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                          Abrir chat
                        </TextoMinimal>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={onAbrirDocumento}
                      style={styles.docChip}
                      accessibilityRole="button"
                      accessibilityLabel="Abrir documento completo"
                      testID="hoja-rapida-abrir-doc"
                    >
                      <FileText size={15} color={MINIMAL.tinta} strokeWidth={1.8} />
                      <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>
                        Ver detalle
                      </TextoMinimal>
                    </Pressable>
                  </View>

                  {/* Desglose compacto */}
                  {verMontos ? (
                    <View style={styles.card}>
                      {lineas.map((linea) => (
                        <View key={linea.id} style={styles.row}>
                          <TextoMinimal size={15} color="#E4E4E7" style={styles.flex} numberOfLines={1}>
                            {linea.label}{linea.cantidad > 1 ? ` × ${linea.cantidad}` : ''}
                          </TextoMinimal>
                          <TextoMinimal peso="medio" size={15} style={styles.tabular}>
                            {linea.sugerida && !linea.cobra
                              ? 'No se cobra'
                              : (linea.monto == null ? 'Incompleto' : formatearMontoCLP(linea.monto))}
                          </TextoMinimal>
                        </View>
                      ))}
                      {(cotizacion.descuento_clp || 0) > 0 ? (
                        <View style={styles.row}>
                          <TextoMinimal size={15} color={MINIMAL.servicio}>Descuento</TextoMinimal>
                          <TextoMinimal peso="medio" size={15} style={styles.tabular}>
                            −{formatearMontoCLP(cotizacion.descuento_clp)}
                          </TextoMinimal>
                        </View>
                      ) : null}
                      <View style={[styles.row, styles.rowTotal, !parcialTexto && styles.rowLast]}>
                        <TextoMinimal size={16} color={MINIMAL.tenue}>Total</TextoMinimal>
                        <TextoMinimal peso="semi" size={22} style={styles.tabular}>
                          {textoTotalCobradoAlCliente(cotizacion)}
                        </TextoMinimal>
                      </View>
                      {parcialTexto ? (
                        <View style={[styles.row, styles.rowLast]}>
                          <TextoMinimal size={13} color={MINIMAL.apagado}>Suma parcial</TextoMinimal>
                          <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.tabular}>
                            {parcialTexto}
                          </TextoMinimal>
                        </View>
                      ) : null}
                    </View>
                  ) : null}

                  {/* Seguimiento real compacto */}
                  {eventos.length > 0 ? (
                    <View style={styles.segCard}>
                      <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado} style={styles.segTitle}>
                        Seguimiento
                      </TextoMinimal>
                      {eventos.map((ev, idx) => (
                        <View
                          key={ev.id}
                          style={[styles.segRow, idx === eventos.length - 1 && styles.rowLast]}
                        >
                          <View style={[styles.segDot, ev.hecho && styles.segDotOn]} />
                          <View style={styles.flex}>
                            <TextoMinimal size={14} color={ev.hecho ? MINIMAL.tinta : MINIMAL.apagado}>
                              {ev.etiqueta}
                            </TextoMinimal>
                            <TextoMinimal size={12.5} color={MINIMAL.servicio}>
                              {ev.detalle}
                            </TextoMinimal>
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </ScrollView>

                {/* Acciones según estado */}
                <View style={styles.footer}>
                  {busy ? (
                    <View style={styles.busyWrap}>
                      <ActivityIndicator color={MINIMAL.tinta} />
                    </View>
                  ) : estadoVista === 'enviada' ? (
                    <View style={styles.two}>
                      <Pressable
                        onPress={onRechazar}
                        style={[styles.btnSec, styles.btnFlex]}
                        accessibilityRole="button"
                        accessibilityLabel="No aceptó"
                      >
                        <X size={17} color={MINIMAL.tinta} strokeWidth={1.9} />
                        <TextoMinimal peso="semi" size={15} color={MINIMAL.tinta}>No aceptó</TextoMinimal>
                      </Pressable>
                      <Pressable
                        onPress={onAceptar}
                        style={[styles.btnPri, styles.btnFlex]}
                        accessibilityRole="button"
                        accessibilityLabel="Marcar aprobada"
                      >
                        <Check size={17} color={MINIMAL.sobreBlanco} strokeWidth={2.2} />
                        <TextoMinimal peso="semi" size={15} color={MINIMAL.sobreBlanco}>Aprobada</TextoMinimal>
                      </Pressable>
                    </View>
                  ) : estadoVista === 'aceptada' ? (
                    <Pressable
                      onPress={onAgendar}
                      style={styles.btnPri}
                      accessibilityRole="button"
                      accessibilityLabel="Agendar cita"
                      testID="hoja-rapida-agendar"
                    >
                      <CalendarCheck size={18} color={MINIMAL.sobreBlanco} strokeWidth={2} />
                      <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                        Agendar cita
                      </TextoMinimal>
                    </Pressable>
                  ) : estadoVista === 'borrador' ? (
                    <View style={styles.two}>
                      {puedeEliminar ? (
                        <Pressable
                          onPress={onEliminar}
                          style={styles.btnDanger}
                          accessibilityRole="button"
                          accessibilityLabel="Eliminar borrador"
                        >
                          <Trash2 size={18} color="#E58A8A" strokeWidth={1.8} />
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={onAbrirDocumento}
                        style={[styles.btnPri, styles.btnFlex]}
                        accessibilityRole="button"
                        accessibilityLabel="Continuar cotización"
                      >
                        <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                          Continuar cotización
                        </TextoMinimal>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={onAbrirDocumento}
                      style={styles.btnSec}
                      accessibilityRole="button"
                      accessibilityLabel="Ver detalle"
                    >
                      <TextoMinimal peso="semi" size={16} color={MINIMAL.tinta}>
                        Ver detalle
                      </TextoMinimal>
                    </Pressable>
                  )}
                </View>
              </>
            )}
          </Animated.View>
        </View>
      </FuenteMinimalContext.Provider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  overlayDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: '#16161A',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '86%',
    width: '100%',
  },
  sheetDesktop: {
    borderRadius: 32,
    borderWidth: 1,
    maxWidth: 460,
    maxHeight: '84%',
  },
  grab: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#4A4A50',
    alignSelf: 'center',
    marginBottom: 16,
  },
  loading: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titulo: {
    marginTop: 14,
    letterSpacing: -0.5,
  },
  sub: {
    marginTop: 4,
  },
  contactoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  iconOff: {
    opacity: 0.35,
  },
  chatChip: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docChip: {
    marginLeft: 'auto',
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  card: {
    marginTop: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rowTotal: {
    minHeight: 52,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  segCard: {
    marginTop: 12,
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  segTitle: {
    marginBottom: 4,
  },
  segRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  segDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#3A3A40',
    marginTop: 6,
  },
  segDotOn: {
    backgroundColor: MINIMAL.tinta,
  },
  footer: {
    paddingTop: 12,
  },
  busyWrap: {
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  two: {
    flexDirection: 'row',
    gap: 10,
  },
  btnFlex: {
    flex: 1,
  },
  btnPri: {
    height: 54,
    borderRadius: 27,
    backgroundColor: MINIMAL.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  btnSec: {
    height: 54,
    borderRadius: 27,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  btnDanger: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(229,138,138,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(229,138,138,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
