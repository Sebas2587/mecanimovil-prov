import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  MessageCircle,
  MoreHorizontal,
  X,
} from 'lucide-react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import {
  BotonIconoMinimal,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { RegistrarCompraCard } from '@/components/cotizacion/RegistrarCompraCard';
import { useVerMontos } from '@/hooks/useVerMontos';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  encabezadoEstadoDetalle,
  eventosSeguimientoDetalle,
  pasosLineaEstado,
  resumenTarjetaDetalle,
} from '@/utils/detalleCotizacionMinimal';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { haptics } from '@/utils/haptics';
import {
  patenteSeguimiento,
  vehiculoSeguimiento,
} from '@/utils/seguimientoCotizacion';

function AparicionMinimal({
  children,
  reducir,
}: {
  children: React.ReactNode;
  reducir: boolean;
}) {
  if (reducir) return <>{children}</>;
  return <Animated.View entering={FadeIn.duration(220)}>{children}</Animated.View>;
}

export interface DetalleCotizacionMinimalProps {
  cotizacion: CotizacionCanal;
  titulo: string;
  guardando: boolean;
  accionLead: boolean;
  trabajoEntregado: boolean;
  tieneHorarioAgendado: boolean;
  onVolver: () => void;
  onReenviar: () => void;
  onRecordarWhatsApp: () => void;
  onCopiarLink: () => void;
  onVerComoCliente: () => void;
  onVerConversacion: () => void;
  onMarcarAceptada: () => void;
  onCorregir: () => void;
  onCerrarCaso: () => void;
  onAgendarCita: () => void;
  onVerCita: () => void;
  onVerTrabajo: () => void;
  onCotizacionAdicional: () => void;
  onAbrirEditorCompleto: () => void;
}

export function DetalleCotizacionMinimal({
  cotizacion,
  titulo,
  guardando,
  accionLead,
  trabajoEntregado,
  tieneHorarioAgendado,
  onVolver,
  onReenviar,
  onRecordarWhatsApp,
  onCopiarLink,
  onVerComoCliente,
  onVerConversacion,
  onMarcarAceptada,
  onCorregir,
  onCerrarCaso,
  onAgendarCita,
  onVerCita,
  onVerTrabajo,
  onCotizacionAdicional,
  onAbrirEditorCompleto,
}: DetalleCotizacionMinimalProps) {
  const interCargada = useFuenteMinimal();
  const reducir = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancha = width >= 720;
  const estrecha = width < 360;
  const verMontos = useVerMontos();

  const [seguimientoAbierto, setSeguimientoAbierto] = useState(false);
  const [opcionesAbiertas, setOpcionesAbiertas] = useState(false);
  const [compraAbierta, setCompraAbierta] = useState(false);

  const pasos = useMemo(() => pasosLineaEstado(cotizacion), [cotizacion]);
  const encabezado = useMemo(() => encabezadoEstadoDetalle(cotizacion), [cotizacion]);
  const eventos = useMemo(() => eventosSeguimientoDetalle(cotizacion), [cotizacion]);
  const resumen = useMemo(() => resumenTarjetaDetalle(cotizacion), [cotizacion]);

  const patente = patenteSeguimiento(cotizacion.vehiculo_patente);
  const vehiculoBase = vehiculoSeguimiento(cotizacion);
  const cilindraje = (cotizacion.vehiculo_cilindraje || '').trim();
  const vehiculo = cilindraje && !vehiculoBase.includes(cilindraje)
    ? `${vehiculoBase} · ${cilindraje}`
    : vehiculoBase;
  const cliente = cotizacion.cliente_nombre?.trim() || 'Cliente';
  const shareUrl = cotizacion.share_url || cotizacion.url_publica || '';

  const puedeCerrarCaso = !trabajoEntregado && (
    cotizacion.estado === 'enviada'
    || (
      cotizacion.estado === 'aceptada'
      && (cotizacion.es_cotizacion_adicional || !tieneHorarioAgendado)
    )
  );
  const sinAgendaAceptada = cotizacion.estado === 'aceptada' && !tieneHorarioAgendado && !trabajoEntregado;
  const tieneRepuestos = (cotizacion.repuestos ?? []).length > 0;
  const hechosCount = useMemo(() => eventos.filter((e) => e.hecho).length, [eventos]);
  const ocupado = guardando || accionLead;

  return (
    <FuenteMinimalContext.Provider value={interCargada}>
      <View
        style={[
          styles.screen,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
        testID="detalle-cotizacion-minimal"
      >
        <View style={[styles.columna, ancha && styles.columnaAncha]}>
          {/* Barra superior */}
          <View style={styles.topBar}>
            <BotonIconoMinimal
              onPress={onVolver}
              label="Volver"
              testID="detalle-minimal-volver"
            >
              <ChevronLeft size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            </BotonIconoMinimal>

            <TextoMinimal
              peso="medio"
              size={15}
              color={MINIMAL.tenue}
              numberOfLines={1}
              style={styles.topTitle}
            >
              {titulo}
            </TextoMinimal>

            <BotonIconoMinimal
              onPress={() => {
                haptics.seleccion();
                setOpcionesAbiertas(true);
              }}
              label="Más opciones"
              testID="detalle-minimal-opciones"
            >
              <MoreHorizontal size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            </BotonIconoMinimal>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <AparicionMinimal key={`detalle-${cotizacion.id}-${encabezado.vista}`} reducir={reducir}>
              <View>
                {/* Línea de estados (v1 .tl) */}
                <View
                  style={[styles.tl, estrecha && styles.tlEstrecha]}
                  accessibilityRole="summary"
                  testID="detalle-minimal-timeline"
                >
                  {pasos.map((paso, index) => {
                    const esHecho = paso.estado === 'hecho';
                    const esActual = paso.estado === 'actual';
                    const esRechazada = paso.estado === 'rechazada';
                    return (
                      <React.Fragment key={paso.clave}>
                        <View style={[styles.tlItem, estrecha && styles.tlItemEstrecha]}>
                          <View
                            style={[
                              styles.tlDot,
                              esHecho && styles.tlDotHecho,
                              esActual && styles.tlDotActual,
                              esRechazada && styles.tlDotRechazada,
                            ]}
                          >
                            {esHecho ? (
                              <Check size={12} color={MINIMAL.sobreBlanco} strokeWidth={2.6} />
                            ) : esActual ? (
                              <View style={styles.tlInnerDot} />
                            ) : esRechazada ? (
                              <View style={styles.tlInnerDotRechazada} />
                            ) : null}
                          </View>
                          <TextoMinimal
                            peso={esActual || esRechazada ? 'semi' : 'regular'}
                            size={estrecha ? 11.5 : 12.5}
                            color={
                              esActual
                                ? MINIMAL.tinta
                                : esRechazada
                                  ? '#E58A8A'
                                  : esHecho
                                    ? MINIMAL.filtro
                                    : '#7E7E85'
                            }
                            numberOfLines={1}
                          >
                            {paso.etiqueta}
                          </TextoMinimal>
                        </View>
                        {index < pasos.length - 1 ? <View style={styles.tlLine} /> : null}
                      </React.Fragment>
                    );
                  })}
                </View>

                {/* Estado en grande (v1 .state-h) */}
                <View style={styles.stateH}>
                  <TextoMinimal
                    peso="semi"
                    size={estrecha ? 30 : 34}
                    style={styles.stateTitle}
                    accessibilityRole="header"
                    testID="detalle-minimal-estado-titulo"
                  >
                    {encabezado.titulo}
                  </TextoMinimal>
                  <TextoMinimal size={15} color={MINIMAL.servicio} style={styles.stateSub}>
                    {encabezado.subtitulo}
                  </TextoMinimal>
                </View>

                {/* Tarjeta de resumen (v1 .dcard) */}
                <View style={styles.dcard} testID="detalle-minimal-resumen">
                  <View style={styles.qcTop}>
                    <PlacaPatente texto={patente} />
                    <TextoMinimal
                      size={14}
                      color={MINIMAL.secundario}
                      numberOfLines={1}
                      style={styles.cli}
                    >
                      {cliente}
                    </TextoMinimal>
                  </View>

                  <TextoMinimal peso="semi" size={19} style={styles.qcVeh} numberOfLines={2}>
                    {vehiculo}
                  </TextoMinimal>

                  {cotizacion.servicio_nombre?.trim() ? (
                    <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.svcSub} numberOfLines={2}>
                      {cotizacion.servicio_nombre.trim()}
                    </TextoMinimal>
                  ) : null}

                  <View style={styles.dsep} />

                  {verMontos ? (
                    <>
                      <View style={styles.row}>
                        <TextoMinimal size={16} color="#E4E4E7" style={styles.rowLabel}>
                          Mano de obra
                        </TextoMinimal>
                        <TextoMinimal peso="medio" size={16} style={styles.tabular}>
                          {resumen.manoObraMonto == null
                            ? 'Incompleto'
                            : formatearMontoCLP(resumen.manoObraMonto)}
                        </TextoMinimal>
                      </View>

                      {resumen.repuestosCantidad > 0 ? (
                        <View style={styles.row}>
                          <TextoMinimal size={16} color="#E4E4E7" style={styles.rowLabel}>
                            {`Repuestos (${resumen.repuestosCantidad})`}
                          </TextoMinimal>
                          <TextoMinimal peso="medio" size={16} style={styles.tabular}>
                            {resumen.repuestosMonto == null
                              ? 'Incompleto'
                              : formatearMontoCLP(resumen.repuestosMonto)}
                          </TextoMinimal>
                        </View>
                      ) : null}

                      {resumen.descuentoClp > 0 ? (
                        <View style={styles.row}>
                          <TextoMinimal size={16} color="#E4E4E7" style={styles.rowLabel}>
                            Descuento
                          </TextoMinimal>
                          <TextoMinimal peso="medio" size={16} style={styles.tabular}>
                            {`−${formatearMontoCLP(resumen.descuentoClp)}`}
                          </TextoMinimal>
                        </View>
                      ) : null}

                      <View style={styles.dsep} />

                      <View style={[styles.row, styles.rowBig, !resumen.sumaParcialTexto && styles.rowLast]}>
                        <TextoMinimal size={16} color={MINIMAL.tenue}>
                          Total
                        </TextoMinimal>
                        <TextoMinimal
                          peso="semi"
                          size={24}
                          style={[styles.totalVal, styles.tabular]}
                          testID="detalle-minimal-total"
                        >
                          {resumen.totalTexto}
                        </TextoMinimal>
                      </View>

                      {resumen.sumaParcialTexto ? (
                        <View style={[styles.row, styles.rowLast]}>
                          <TextoMinimal size={13} color={MINIMAL.apagado}>
                            Suma parcial
                          </TextoMinimal>
                          <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={styles.tabular}>
                            {resumen.sumaParcialTexto}
                          </TextoMinimal>
                        </View>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <View style={styles.row}>
                        <TextoMinimal size={16} color="#E4E4E7">
                          Modalidad
                        </TextoMinimal>
                        <TextoMinimal peso="medio" size={15} color={MINIMAL.secundario}>
                          {cotizacion.modalidad === 'domicilio' ? 'A domicilio' : 'En taller'}
                        </TextoMinimal>
                      </View>
                      <View style={[styles.row, styles.rowLast]}>
                        <TextoMinimal size={13} color={MINIMAL.apagado}>
                          Montos visibles solo con permiso de finanzas
                        </TextoMinimal>
                      </View>
                    </>
                  )}
                </View>

                {/* Seguimiento desplegable ligero (solo datos reales) */}
                {eventos.length > 0 ? (
                  <View style={styles.segBloque}>
                    <Pressable
                      onPress={() => {
                        haptics.seleccion();
                        setSeguimientoAbierto((v) => !v);
                      }}
                      style={styles.segToggle}
                      accessibilityRole="button"
                      accessibilityLabel="Seguimiento de la cotización"
                      accessibilityState={{ expanded: seguimientoAbierto }}
                      testID="detalle-minimal-seguimiento-toggle"
                    >
                      <TextoMinimal peso="medio" size={14} color={MINIMAL.servicio}>
                        Seguimiento
                      </TextoMinimal>
                      <View style={styles.segRight}>
                        <TextoMinimal size={13} color={MINIMAL.apagado}>
                          {hechosCount === 1 ? '1 evento' : `${hechosCount} eventos`}
                        </TextoMinimal>
                        {seguimientoAbierto ? (
                          <ChevronUp size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
                        ) : (
                          <ChevronDown size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
                        )}
                      </View>
                    </Pressable>

                    {seguimientoAbierto ? (
                      <AparicionMinimal key="seg-lista" reducir={reducir}>
                        <View style={styles.segCard} testID="detalle-minimal-seguimiento-lista">
                          {eventos.map((ev, idx) => (
                            <View
                              key={ev.id}
                              style={[styles.segRow, idx === eventos.length - 1 && styles.rowLast]}
                            >
                              <View
                                style={[
                                  styles.segDot,
                                  ev.hecho && styles.segDotHecho,
                                  ev.hecho && ev.tono === 'ok' && styles.segDotOk,
                                  ev.hecho && ev.tono === 'alerta' && styles.segDotAlerta,
                                ]}
                              />
                              <View style={styles.flex}>
                                <TextoMinimal
                                  peso={ev.hecho ? 'medio' : 'regular'}
                                  size={15}
                                  color={ev.hecho ? MINIMAL.tinta : MINIMAL.apagado}
                                >
                                  {ev.etiqueta}
                                </TextoMinimal>
                                <TextoMinimal size={13} color={MINIMAL.servicio} style={styles.segDetalle}>
                                  {ev.detalle}
                                </TextoMinimal>
                              </View>
                            </View>
                          ))}
                        </View>
                      </AparicionMinimal>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </AparicionMinimal>
          </ScrollView>

          {/* CTA inferior según estado (v1 .cta / .cta.two) */}
          {encabezado.vista === 'enviada' ? (
            <View style={[styles.ctaWrap, shareUrl ? (estrecha ? styles.ctaStack : styles.ctaTwo) : null]}>
              {shareUrl ? (
                <Pressable
                  onPress={() => {
                    haptics.ligero();
                    onReenviar();
                  }}
                  disabled={ocupado}
                  style={[styles.btnSec, !estrecha && styles.btnFlex, ocupado && styles.btnDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Reenviar por WhatsApp"
                  testID="detalle-minimal-reenviar"
                >
                  <MessageCircle size={18} color={MINIMAL.tinta} strokeWidth={1.9} />
                  <TextoMinimal peso="semi" size={16} color={MINIMAL.tinta} numberOfLines={1}>
                    Reenviar
                  </TextoMinimal>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => {
                  haptics.medio();
                  onMarcarAceptada();
                }}
                disabled={ocupado}
                style={[styles.btnPri, shareUrl && !estrecha && styles.btnFlex, ocupado && styles.btnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Marcar aprobada"
                testID="detalle-minimal-marcar-aprobada"
              >
                {accionLead ? (
                  <ActivityIndicator color={MINIMAL.sobreBlanco} />
                ) : (
                  <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco} numberOfLines={1}>
                    Marcar aprobada
                  </TextoMinimal>
                )}
              </Pressable>
            </View>
          ) : sinAgendaAceptada ? (
            <View style={styles.ctaWrap}>
              {cotizacion.cita_personal_id ? (
                <Pressable
                  onPress={() => {
                    haptics.medio();
                    onAgendarCita();
                  }}
                  disabled={ocupado}
                  style={[styles.btnPri, ocupado && styles.btnDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Agendar cita"
                  testID="detalle-minimal-agendar"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                    Agendar cita
                  </TextoMinimal>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    haptics.medio();
                    onCorregir();
                  }}
                  disabled={ocupado}
                  style={[styles.btnPri, ocupado && styles.btnDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Agregar ítem y avisar"
                  testID="detalle-minimal-corregir"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                    Agregar ítem y avisar
                  </TextoMinimal>
                </Pressable>
              )}
            </View>
          ) : tieneHorarioAgendado && cotizacion.cita_personal_id ? (
            <View style={styles.ctaWrap}>
              <Pressable
                onPress={() => {
                  haptics.medio();
                  onVerCita();
                }}
                style={styles.btnPri}
                accessibilityRole="button"
                accessibilityLabel="Ver cita"
                testID="detalle-minimal-ver-cita"
              >
                <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                  Ver cita
                </TextoMinimal>
              </Pressable>
            </View>
          ) : trabajoEntregado && cotizacion.cita_ultima_id ? (
            <View style={styles.ctaWrap}>
              <Pressable
                onPress={() => {
                  haptics.ligero();
                  onVerTrabajo();
                }}
                style={styles.btnSec}
                accessibilityRole="button"
                accessibilityLabel="Ver el trabajo"
                testID="detalle-minimal-ver-trabajo"
              >
                <TextoMinimal peso="semi" size={17} color={MINIMAL.tinta}>
                  Ver el trabajo
                </TextoMinimal>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Hoja inferior: ··· Opciones secundarias */}
        {opcionesAbiertas ? (
          <View style={styles.sheetOverlay} testID="detalle-minimal-sheet-opciones">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setOpcionesAbiertas(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar opciones"
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.grab} />
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={17}>Opciones</TextoMinimal>
                <BotonIconoMinimal onPress={() => setOpcionesAbiertas(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>

              <ScrollView showsVerticalScrollIndicator={false}>
                {tieneHorarioAgendado && cotizacion.cita_personal_id ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onCotizacionAdicional();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Cotización adicional"
                  >
                    <TextoMinimal peso="medio" size={16}>Cotización adicional</TextoMinimal>
                  </Pressable>
                ) : null}

                {cotizacion.estado === 'enviada' ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onCorregir();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Corregir cotización"
                    testID="detalle-minimal-opt-corregir"
                  >
                    <TextoMinimal peso="medio" size={16}>Corregir cotización</TextoMinimal>
                  </Pressable>
                ) : null}

                {sinAgendaAceptada ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onCorregir();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Agregar ítem y avisar"
                  >
                    <TextoMinimal peso="medio" size={16}>Agregar ítem y avisar</TextoMinimal>
                  </Pressable>
                ) : null}

                {shareUrl && cotizacion.estado === 'enviada' && !cotizacion.entrega_pendiente_compartir ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onRecordarWhatsApp();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Recordar por WhatsApp"
                  >
                    <TextoMinimal peso="medio" size={16}>Recordar por WhatsApp</TextoMinimal>
                  </Pressable>
                ) : null}

                {shareUrl && cotizacion.estado !== 'enviada' ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onReenviar();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Compartir por WhatsApp"
                  >
                    <TextoMinimal peso="medio" size={16}>Compartir por WhatsApp</TextoMinimal>
                  </Pressable>
                ) : null}

                {shareUrl ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onCopiarLink();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Copiar link"
                  >
                    <TextoMinimal peso="medio" size={16}>Copiar link</TextoMinimal>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => {
                    setOpcionesAbiertas(false);
                    onVerComoCliente();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Ver como el cliente"
                >
                  <TextoMinimal peso="medio" size={16}>Ver como el cliente</TextoMinimal>
                </Pressable>

                {cotizacion.conversation ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onVerConversacion();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Ver conversación"
                  >
                    <TextoMinimal peso="medio" size={16}>Ver conversación</TextoMinimal>
                  </Pressable>
                ) : null}

                {verMontos && tieneRepuestos && cotizacion.estado !== 'borrador' ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      setCompraAbierta(true);
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Registrar compra de repuestos"
                  >
                    <TextoMinimal peso="medio" size={16}>Registrar compra de repuestos</TextoMinimal>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => {
                    setOpcionesAbiertas(false);
                    onAbrirEditorCompleto();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir editor completo"
                  testID="detalle-minimal-opt-editor"
                >
                  <TextoMinimal peso="medio" size={16}>Abrir editor completo</TextoMinimal>
                </Pressable>

                {puedeCerrarCaso ? (
                  <Pressable
                    onPress={() => {
                      setOpcionesAbiertas(false);
                      onCerrarCaso();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel={sinAgendaAceptada ? 'El cliente no continuó' : 'Cerrar caso'}
                  >
                    <TextoMinimal peso="medio" size={16} color="#E58A8A">
                      {sinAgendaAceptada ? 'El cliente no continuó' : 'Cerrar caso'}
                    </TextoMinimal>
                  </Pressable>
                ) : null}
              </ScrollView>
            </View>
          </View>
        ) : null}

        {/* Hoja inferior: Registrar compra */}
        {compraAbierta ? (
          <View style={styles.sheetOverlay} testID="detalle-minimal-sheet-compra">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setCompraAbierta(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar registro de compra"
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.grab} />
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={17}>Registrar compra</TextoMinimal>
                <BotonIconoMinimal onPress={() => setCompraAbierta(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>
              <ScrollView showsVerticalScrollIndicator={false}>
                <RegistrarCompraCard cotizacion={cotizacion} />
              </ScrollView>
            </View>
          </View>
        ) : null}
      </View>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  columna: {
    flex: 1,
    width: '100%',
  },
  columnaAncha: {
    maxWidth: 520,
    alignSelf: 'center',
    paddingVertical: 16,
  },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  topTitle: {
    flex: 1,
    textAlign: 'center',
  },
  scrollContent: {
    paddingBottom: 28,
  },
  tl: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 18,
    paddingHorizontal: 28,
  },
  tlEstrecha: {
    paddingHorizontal: 14,
  },
  tlItem: {
    width: 64,
    alignItems: 'center',
    gap: 8,
  },
  tlItemEstrecha: {
    width: 56,
  },
  tlDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#3A3A40',
    backgroundColor: MINIMAL.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlDotHecho: {
    backgroundColor: MINIMAL.tinta,
    borderColor: MINIMAL.tinta,
  },
  tlDotActual: {
    borderColor: MINIMAL.tinta,
  },
  tlDotRechazada: {
    borderColor: '#E58A8A',
  },
  tlInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: MINIMAL.tinta,
  },
  tlInnerDotRechazada: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E58A8A',
  },
  tlLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#2E2E33',
    marginTop: 10,
  },
  stateH: {
    marginTop: 30,
    paddingHorizontal: 24,
  },
  stateTitle: {
    letterSpacing: -1.02,
    lineHeight: 38,
  },
  stateSub: {
    marginTop: 8,
    lineHeight: 21,
  },
  dcard: {
    marginTop: 26,
    marginHorizontal: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  qcTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cli: {
    flexShrink: 1,
    textAlign: 'right',
  },
  qcVeh: {
    marginTop: 12,
    letterSpacing: -0.3,
    lineHeight: 24,
  },
  svcSub: {
    marginTop: 4,
    lineHeight: 19,
  },
  dsep: {
    height: 8,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  rowLabel: {
    flex: 1,
  },
  rowBig: {
    minHeight: 58,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  totalVal: {
    letterSpacing: -0.48,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  segBloque: {
    marginTop: 16,
    marginHorizontal: 16,
  },
  segToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  segRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  segCard: {
    marginTop: 4,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  segRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  segDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3A3A40',
    marginTop: 6,
  },
  segDotHecho: {
    backgroundColor: MINIMAL.tinta,
  },
  segDotOk: {
    backgroundColor: '#6FD39A',
  },
  segDotAlerta: {
    backgroundColor: '#E58A8A',
  },
  segDetalle: {
    marginTop: 2,
  },
  ctaWrap: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  ctaTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  ctaStack: {
    flexDirection: 'column-reverse',
    gap: 10,
  },
  btnFlex: {
    flex: 1,
  },
  btnPri: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINIMAL.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  btnSec: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  sheetOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
    zIndex: 20,
  },
  sheetCard: {
    backgroundColor: '#16161A',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '78%',
  },
  grab: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#4A4A50',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetItem: {
    minHeight: 50,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
});
