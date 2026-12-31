import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Trash2, X } from 'lucide-react-native';
import Header from '@/components/Header';
import { CotizacionIaEditor, type CotizacionIaEditorHandle } from '@/components/chats/CotizacionIaEditor';
import { CotizacionEnviadaSiguientePaso } from '@/components/cotizacion/CotizacionEnviadaSiguientePaso';
import { RegistrarCompraCard } from '@/components/cotizacion/RegistrarCompraCard';
import { CotizacionBorradorAcciones } from '@/components/cotizacion/CotizacionBorradorAcciones';
import { COPY_PRECIO_TALLER, pendientesPrecioCotizacion } from '@/components/cotizacion/repuestoCerteza';
import { TallerPildora } from '@/components/taller/TallerPildora';
import { InstitutionalTag } from '@/app/design-system/components/InstitutionalTag';
import { InstitutionalText } from '@/app/design-system/components/InstitutionalText';
import { etiquetaAgenda } from '@/components/chats/OmnichannelChatHeader';
import { COLORS, SPACING } from '@/app/design-system/tokens';
import { useWebVisualViewport, webFooterBottom } from '@/hooks/useWebVisualViewport';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { hostScreenStyles } from '@/app/design-system/components';
import {
  useCotizacionCanalDetalleQuery,
  COTIZACION_CANAL_DETALLE_QUERY_KEY,
} from '@/hooks/useCotizacionCanalDetalleQuery';
import { AGENTE_IA_BORRADORES_KEY } from '@/hooks/useAgenteIaQueries';
import { COTIZACIONES_CANAL_QUERY_KEY } from '@/hooks/useCotizacionesCanalTallerQuery';
import { useVerMontos } from '@/hooks/useVerMontos';
import { VistaPreviaCotizacionClienteModal } from '@/components/chats/VistaPreviaCotizacionClienteModal';
import { BotonIconoMinimal, FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import { CotizadorPasoMinimal } from '@/components/minimal/CotizadorPasoMinimal';
import { AgendarCitaMinimalSheet } from '@/components/minimal/AgendarCitaMinimalSheet';
import { DetalleCotizacionMinimal } from '@/components/minimal/DetalleCotizacionMinimal';
import cotizacionCanalService, {
  adicionalRequiereFecha,
  cotizacionEsActualizacion,
  cotizacionPermiteEdicionCompleta,
  cotizacionPermiteEnviar,
  errorEnvioFirme,
  mergeRepuestosPreservandoEdicion,
  payloadEdicionCotizacion,
  type CotizacionCanal,
} from '@/services/cotizacionCanalService';
import { HOLD_REVEAL_PRECIOS_MS, shouldHoldRevealForPrecios } from '@/utils/cotizacionPreciosWeb';
import { textoEtapaGeneracion } from '@/utils/cotizadorMinimal';
import { invalidateProveedorComercialQueries } from '@/utils/invalidateProveedorComercial';
import { showAlert, showAlertButtons, showConfirm } from '@/utils/platformAlert';
import { pedirConfirmacionEliminarCotizacion } from '@/utils/eliminarCotizacionTaller';
import { gateEnviarCotizacionTaller } from '@/utils/envioCotizacionTaller';
import { envioTotalBloqueado } from '@/utils/totalesCotizacion';
import {
  CLIPBOARD_MENSAJE_COPIADO,
  cuerpoEnvioExitoso,
  folioCotizacionLabel,
  requiereEntregaManual,
  tituloEnvioExitoso,
} from '@/utils/entregaCotizacionCopy';
import { omnichannelChatHref } from '@/utils/chatRoutes';
import { useEnvioConDeshacer } from '@/components/estados/useEnvioConDeshacer';
import {
  abrirWhatsAppCotizacion,
  mensajeSeguimientoCotizacion,
} from '@/utils/compartirCotizacionCliente';
import {
  avisarCopiaLink,
  compartirCotizacionPorWhatsApp,
  ofrecerEntregaCotizacionEnviada,
} from '@/utils/ofrecerEntregaCotizacion';

const I = COLORS.institutional;
const STACK_OPTIONS = { headerShown: false } as const;
const NOOP = () => {};

function snapshot(c: CotizacionCanal): string {
  return JSON.stringify({
    servicio_nombre: c.servicio_nombre,
    descripcion_problema: c.descripcion_problema,
    modalidad: c.modalidad,
    direccion_servicio: c.direccion_servicio ?? '',
    vehiculo_marca: c.vehiculo_marca,
    vehiculo_modelo: c.vehiculo_modelo,
    vehiculo_anio: c.vehiculo_anio ?? null,
    vehiculo_patente: c.vehiculo_patente ?? '',
    vehiculo_cilindraje: c.vehiculo_cilindraje ?? '',
    vehiculo_vin: c.vehiculo_vin ?? '',
    tipo_motor: c.tipo_motor ?? '',
    mano_obra_clp: c.mano_obra_clp,
    mano_obra_lineas: c.mano_obra_lineas ?? [],
    repuestos: c.repuestos ?? [],
    descuento_tipo: c.descuento_tipo ?? '',
    descuento_alcance: c.descuento_alcance ?? 'total',
    descuento_valor: c.descuento_valor ?? null,
    dias_validez: c.dias_validez ?? 7,
    duracion_minutos_estimada: c.duracion_minutos_estimada ?? null,
    notas_internas: c.notas_internas ?? '',
    politicas_cotizacion: c.politicas_cotizacion ?? '',
    ejecucion_adicional: c.ejecucion_adicional ?? null,
    fecha_propuesta: c.fecha_propuesta ?? null,
    hora_propuesta: c.hora_propuesta ?? null,
  });
}

export default function CotizacionCanalDetalleScreen() {
  const { id, actualizar } = useLocalSearchParams<{ id: string; actualizar?: string }>();
  const parsedId = Number(id);
  const insets = useSafeAreaInsets();
  const interCargada = useFuenteMinimal();
  const verMontos = useVerMontos();
  const webViewport = useWebVisualViewport();
  const footerBottom = webFooterBottom(webViewport, insets.bottom, SPACING.fixed.md);
  const qc = useQueryClient();

  const { data, isPending, isError, refetch } = useCotizacionCanalDetalleQuery(
    Number.isFinite(parsedId) ? parsedId : undefined,
  );

  const [draft, setDraft] = useState<CotizacionCanal | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [accionLead, setAccionLead] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [tipoPreview, setTipoPreview] = useState<'estimacion' | 'cotizacion'>('cotizacion');
  const editorRef = useRef<CotizacionIaEditorHandle>(null);
  const tipoEnvioRef = useRef<'estimacion' | 'cotizacion'>('cotizacion');
  const draftRef = useRef<CotizacionCanal | null>(null);
  const persistSeqRef = useRef(0);
  const [holdExpired, setHoldExpired] = useState(false);
  const [cancelandoBusqueda, setCancelandoBusqueda] = useState(false);
  const [editando, setEditando] = useState(false);
  const [modoEditorCompleto, setModoEditorCompleto] = useState(false);
  const [agendarAbierto, setAgendarAbierto] = useState(false);

  useEffect(() => {
    if (!data) return;
    setDraft((prev) => {
      if (!prev || prev.id !== data.id) return { ...data };
      if (prev.estado !== data.estado) return { ...data };
      const prevEn = prev.actualizado_en || '';
      const nextEn = data.actualizado_en || '';
      if (nextEn && prevEn && nextEn < prevEn) return prev;
      const prevWeb = prev.metadata?.busqueda_web_estado;
      const nextWeb = data.metadata?.busqueda_web_estado;
      if (prevWeb === 'pendiente' && nextWeb && nextWeb !== 'pendiente') {
        const prevCount = (prev.repuestos ?? []).length;
        const nextCount = (data.repuestos ?? []).length;
        if (nextCount < prevCount) return prev;
        return {
          ...data,
          repuestos: mergeRepuestosPreservandoEdicion(prev.repuestos ?? [], data.repuestos ?? []),
        };
      }
      if (nextWeb === 'pendiente' && data.metadata) {
        return {
          ...prev,
          metadata: {
            ...(prev.metadata || {}),
            ...data.metadata,
          },
          actualizado_en: nextEn || prevEn,
        };
      }
      return prev;
    });
  }, [data]);

  draftRef.current = draft;

  useEffect(() => {
    setEditando(false);
    setModoEditorCompleto(false);
    setAgendarAbierto(false);
  }, [parsedId]);

  const holdPrecios = shouldHoldRevealForPrecios(data) && !holdExpired;
  const cancelarBusqueda = useCallback(async () => {
    if (!Number.isFinite(parsedId) || cancelandoBusqueda) return;
    setCancelandoBusqueda(true);
    try {
      await cotizacionCanalService.cancelarBusqueda(parsedId);
      setHoldExpired(true);
      await refetch();
    } catch {
      showAlert('No se pudo cancelar', 'La búsqueda sigue en curso.');
    } finally {
      setCancelandoBusqueda(false);
    }
  }, [cancelandoBusqueda, parsedId, refetch]);

  useEffect(() => {
    if (!shouldHoldRevealForPrecios(data)) {
      setHoldExpired(false);
      return;
    }
    const timer = setTimeout(() => setHoldExpired(true), HOLD_REVEAL_PRECIOS_MS);
    return () => clearTimeout(timer);
  }, [data]);

  const editable = Boolean(draft && cotizacionPermiteEdicionCompleta(draft));
  const esEmitida = draft?.estado === 'enviada' || draft?.estado === 'aceptada';
  const modoVista = Boolean(esEmitida && editable && !editando);
  const tieneHorarioAgendado = Boolean(draft?.tiene_horario_agendado);
  const trabajoEntregado = Boolean(
    draft?.estado === 'aceptada'
    && draft.cita_ultima_estado === 'cerrada'
    && !tieneHorarioAgendado
    && !draft.cita_personal_id,
  );
  const hayCambios = useMemo(() => {
    if (!draft || !data) return false;
    return snapshot(draft) !== snapshot(data);
  }, [draft, data]);

  const invalidateAll = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: [COTIZACION_CANAL_DETALLE_QUERY_KEY, parsedId] });
    await qc.invalidateQueries({ queryKey: [COTIZACIONES_CANAL_QUERY_KEY] });
    qc.invalidateQueries({ queryKey: AGENTE_IA_BORRADORES_KEY });
    invalidateProveedorComercialQueries(qc);
  }, [parsedId, qc]);

  const ofrecerEnvioWhatsAppPersonal = useCallback((
    url: string,
    cot: CotizacionCanal,
    entregaMensaje?: string,
    opts?: { actualizada?: boolean; esLibre?: boolean },
  ) => {
    ofrecerEntregaCotizacionEnviada({
      url,
      cotizacion: cot,
      cuerpo: entregaMensaje,
      actualizada: opts?.actualizada,
      esLibre: opts?.esLibre ?? (cot.es_libre || !cot.conversation),
    });
  }, []);

  const persistirSiHayCambios = useCallback(async () => {
    const current = draftRef.current;
    if (!current?.id) return current;
    if (data && snapshot(current) === snapshot(data)) return current;
    const seq = ++persistSeqRef.current;
    const actualizada = await cotizacionCanalService.actualizar(
      current.id,
      payloadEdicionCotizacion(current),
    );
    const aplicar = (prev: CotizacionCanal | null): CotizacionCanal => {
      if (!prev || prev.id !== actualizada.id) return actualizada;
      return {
        ...actualizada,
        dudas: actualizada.dudas ?? prev.dudas,
        revision_sugerencias: actualizada.revision_sugerencias ?? prev.revision_sugerencias,
        repuestos: mergeRepuestosPreservandoEdicion(
          prev.repuestos ?? [],
          actualizada.repuestos ?? [],
        ),
        mano_obra_lineas: prev.mano_obra_lineas ?? actualizada.mano_obra_lineas,
      };
    };
    if (seq !== persistSeqRef.current) {
      return aplicar(draftRef.current);
    }
    let applied = actualizada;
    setDraft((prev) => {
      applied = aplicar(prev);
      draftRef.current = applied;
      return applied;
    });
    await invalidateAll();
    return applied;
  }, [data, invalidateAll]);

  const draftSnap = draft ? snapshot(draft) : '';
  useEffect(() => {
    if (!hayCambios || !editable || enviando || guardando || previewVisible) return;
    const t = setTimeout(() => {
      void persistirSiHayCambios();
    }, 900);
    return () => clearTimeout(t);
  }, [hayCambios, draftSnap, editable, enviando, guardando, previewVisible, persistirSiHayCambios]);

  const abrirVistaPrevia = useCallback(async (tipo?: 'estimacion' | 'cotizacion') => {
    if (!draft?.id) return;
    if (adicionalRequiereFecha(draft)) {
      showAlert(
        'Fecha requerida',
        'Indica día y hora acordados con el cliente antes de enviar.',
      );
      return;
    }
    const nextTipo = tipo
      || (draft.puede_enviar_firme ? 'cotizacion' : 'estimacion');
    tipoEnvioRef.current = nextTipo;
    setTipoPreview(nextTipo);
    setGuardando(true);
    try {
      await persistirSiHayCambios();
      setPreviewVisible(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { estado?: string[]; detail?: string } } })?.response?.data;
      const texto = Array.isArray(msg?.estado)
        ? msg.estado[0]
        : msg?.detail || (err as Error)?.message || 'No se pudo guardar.';
      showAlert('Error', String(texto));
    } finally {
      setGuardando(false);
    }
  }, [draft, persistirSiHayCambios]);

  const pedirVistaPrevia = useCallback((tipo?: 'estimacion' | 'cotizacion') => {
    if (!draft) return;
    gateEnviarCotizacionTaller(draft, () => abrirVistaPrevia(tipo));
  }, [draft, abrirVistaPrevia]);

  const enviar = useCallback(async (tipo?: 'estimacion' | 'cotizacion') => {
    if (!draft?.id) return;
    const bloqueo = envioTotalBloqueado(draft);
    if (bloqueo) {
      showAlert('Total incompleto', bloqueo);
      return;
    }
    if (adicionalRequiereFecha(draft)) {
      showAlert(
        'Fecha requerida',
        'Indica día y hora acordados con el cliente antes de enviar.',
      );
      return;
    }
    const tipoDoc = tipo || tipoEnvioRef.current;
    setEnviando(true);
    try {
      const persistida = await persistirSiHayCambios();
      const eraUpdate = Boolean(persistida?.numero_publico || draft.numero_publico);
      const res = await cotizacionCanalService.enviar(persistida?.id || draft.id, tipoDoc);
      const cotEnviada = res.cotizacion;
      const url = res.share_url || cotEnviada.share_url || cotEnviada.url_publica;
      const entrega = res.entrega_via || cotEnviada.metadata?.entrega_canal;
      setDraft({ ...cotEnviada });
      setEditando(false);
      setModoEditorCompleto(false);
      setPreviewVisible(false);
      await invalidateAll();
      await refetch();
      if (!url) {
        showAlert('Cotización lista', 'Se guardó, pero no hay link para compartir.');
        return;
      }
      const esLibre = Boolean(cotEnviada.es_libre) || !cotEnviada.conversation;
      if (requiereEntregaManual({
        entregaVia: entrega,
        esLibre,
        conversationId: cotEnviada.conversation,
      })) {
        ofrecerEnvioWhatsAppPersonal(
          url,
          cotEnviada,
          cuerpoEnvioExitoso({
            entregaVia: entrega || 'link_publico',
            numeroPublico: cotEnviada.numero_publico,
            esLibre,
            tieneTelefono: Boolean(cotEnviada.cliente_telefono?.trim()),
            actualizada: eraUpdate,
          }),
          { actualizada: eraUpdate, esLibre },
        );
        return;
      }
      showAlert(
        tituloEnvioExitoso(cotEnviada.numero_publico, { actualizada: eraUpdate }),
        cuerpoEnvioExitoso({
          entregaVia: entrega,
          numeroPublico: cotEnviada.numero_publico,
          actualizada: eraUpdate,
        }),
      );
    } catch (err: unknown) {
      const gate = errorEnvioFirme(err);
      if (gate) {
        showAlertButtons(
          'Faltan precios por confirmar',
          COPY_PRECIO_TALLER.alertaFaltanPrecios,
          [
            { text: 'Ahora no', style: 'cancel' },
            {
              text: 'Confirmar precios',
              onPress: () => editorRef.current?.abrirConfirmarPrecios(),
            },
          ],
        );
        return;
      }
      const msg =
        (err as { response?: { data?: { estado?: string[]; detail?: string } } })?.response?.data;
      const texto = Array.isArray(msg?.estado)
        ? msg.estado[0]
        : msg?.detail || (err as Error)?.message || 'No se pudo enviar la cotización.';
      showAlert('Error', String(texto));
    } finally {
      setEnviando(false);
    }
  }, [draft, invalidateAll, ofrecerEnvioWhatsAppPersonal, persistirSiHayCambios, refetch]);

  const eliminar = useCallback(() => {
    if (!draft?.id) return;
    pedirConfirmacionEliminarCotizacion(async () => {
      setEliminando(true);
      try {
        await cotizacionCanalService.eliminar(draft.id);
        await invalidateAll();
        router.back();
      } finally {
        setEliminando(false);
      }
    });
  }, [draft?.id, invalidateAll]);

  const compartir = useCallback(async () => {
    const url = draft?.share_url || draft?.url_publica;
    if (!url || !draft) return;
    await compartirCotizacionPorWhatsApp(url, draft, {
      actualizada: draft.estado !== 'borrador',
    });
  }, [draft]);

  const copiarLink = useCallback(() => {
    const url = draft?.share_url || draft?.url_publica;
    if (!url) return;
    void avisarCopiaLink(url);
  }, [draft]);

  const recordarWhatsApp = useCallback(async () => {
    const url = draft?.share_url || draft?.url_publica;
    if (!url || !draft) return;
    const mensaje = mensajeSeguimientoCotizacion({
      clienteNombre: draft.cliente_nombre,
      numeroPublico: draft.numero_publico,
      servicio: draft.servicio_nombre,
      url,
    });
    const via = await abrirWhatsAppCotizacion({
      telefono: draft.cliente_telefono,
      mensaje,
      url,
    });
    if (via === 'clipboard') {
      showAlert('Mensaje copiado', CLIPBOARD_MENSAJE_COPIADO);
    }
  }, [draft]);

  const corregirCotizacion = useCallback(async () => {
    if (!draft?.id) return;
    setGuardando(true);
    try {
      const reabierta = await cotizacionCanalService.reabrir(draft.id);
      setDraft({ ...reabierta });
      setEditando(true);
      await invalidateAll();
    } catch {
      showAlert(
        'No se puede actualizar',
        draft.estado === 'aceptada'
          ? 'Solo puedes agregar ítems si la visita todavía no tiene día y hora.'
          : 'Solo puedes corregir una cotización enviada que el cliente todavía no acepta.',
      );
    } finally {
      setGuardando(false);
    }
  }, [draft, invalidateAll]);

  const actualizacionPedida = useRef(false);
  useEffect(() => {
    if (actualizar !== '1' || actualizacionPedida.current) return;
    if (!draft?.id || draft.estado !== 'aceptada' || draft.tiene_horario_agendado) return;
    actualizacionPedida.current = true;
    void corregirCotizacion();
  }, [actualizar, corregirCotizacion, draft?.estado, draft?.id, draft?.tiene_horario_agendado]);

  const marcarAceptada = useCallback(async () => {
    if (!draft?.id) return;
    setAccionLead(true);
    try {
      const actualizada = await cotizacionCanalService.marcarAceptada(draft.id);
      setDraft({ ...actualizada });
      await invalidateAll();
      showAlert('Cotización aceptada', 'Elige día y hora en Por agendar para empezar el trabajo.');
    } catch {
      showAlert('Error', 'Solo cotizaciones enviadas pueden marcarse como aceptadas.');
    } finally {
      setAccionLead(false);
    }
  }, [draft?.id, invalidateAll]);

  const cerrarCaso = useCallback(() => {
    if (!draft?.id) return;
    const sinAgenda = draft.estado === 'aceptada' && !draft.tiene_horario_agendado;
    showConfirm(
      sinAgenda ? 'El cliente no continuó' : 'Cerrar caso',
      sinAgenda
        ? 'Sale de Por agendar. Si hay teléfono, se abre WhatsApp para avisarle que no se agendó la visita.'
        : 'El caso queda cerrado. Podrás seguir viéndolo en rechazadas.',
      {
        confirmText: sinAgenda ? 'Avisar y cerrar' : 'Cerrar caso',
        onConfirm: async () => {
          setAccionLead(true);
          try {
            const actualizada = await cotizacionCanalService.marcarPerdida(draft.id);
            await invalidateAll();
            if (actualizada.cierre === 'terminada') {
              showAlert(
                'Trabajo ya entregado',
                'Esta orden ya quedó terminada, así que no se marcó como perdida.',
              );
              return;
            }
            if (sinAgenda) {
              const tel = (draft.cliente_telefono || '').replace(/\D/g, '');
              const nombre = draft.cliente_nombre?.trim();
              const servicio = (draft.servicio_nombre || 'el servicio').trim();
              const texto = `Hola${nombre ? ` ${nombre}` : ''}, te escribimos del taller. La cotización de ${servicio} quedó cerrada porque no llegamos a agendar la visita. Si quieres retomarla, avísanos.`;
              if (tel) void Linking.openURL(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`);
            }
            router.back();
          } catch (err) {
            const errData = (err as { response?: { data?: { estado?: string | string[] } } })?.response?.data;
            const estado = errData?.estado;
            const mensaje = Array.isArray(estado)
              ? String(estado[0] || '')
              : typeof estado === 'string'
                ? estado
                : '';
            showAlert('No se pudo cerrar', mensaje || 'Revisa si hay una visita con día y hora todavía abierta.');
          } finally {
            setAccionLead(false);
          }
        },
      },
    );
  }, [draft, invalidateAll]);

  const vehiculoMinimal = useMemo(
    () => ({
      ...VEHICULO_PATENTE_VACIO,
      patente: draft?.vehiculo_patente || '',
      marca: draft?.vehiculo_marca || '',
      modelo: draft?.vehiculo_modelo || '',
      anio: draft?.vehiculo_anio ? String(draft.vehiculo_anio) : '',
      cilindraje: draft?.vehiculo_cilindraje || '',
      vin: draft?.vehiculo_vin || '',
      tipoMotor: draft?.tipo_motor || '',
    }),
    [draft],
  );

  // Pantalla de carga o espera de precios web (en estilo minimalista oscuro)
  if (!Number.isFinite(parsedId) || isPending || holdPrecios) {
    return (
      <FuenteMinimalContext.Provider value={interCargada}>
        <View
          style={[
            styles.minimalScreen,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <Stack.Screen options={STACK_OPTIONS} />
          <View style={styles.minimalTopBar}>
            <BotonIconoMinimal onPress={() => router.back()} label="Volver">
              <ChevronLeft size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            </BotonIconoMinimal>
            <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
              Cotización
            </TextoMinimal>
            <View style={styles.minimalTopSpacer} />
          </View>
          {holdPrecios ? (
            <View style={styles.holdWrap}>
              <View style={styles.holdStage} accessibilityLiveRegion="polite">
                <View style={styles.pulsoHalo}>
                  <View style={styles.pulsoPunto} />
                </View>
                <TextoMinimal size={16} color={MINIMAL.tenue}>
                  {textoEtapaGeneracion('precios', data?.metadata?.busqueda_web_progreso ?? null)}
                </TextoMinimal>
              </View>
              <View style={styles.holdFooter}>
                <Pressable
                  onPress={() => void cancelarBusqueda()}
                  disabled={cancelandoBusqueda}
                  style={styles.btnSecMinimal}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.tinta}>
                    {cancelandoBusqueda ? 'Cancelando…' : 'Cancelar'}
                  </TextoMinimal>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.center}>
              <ActivityIndicator color={MINIMAL.tinta} />
            </View>
          )}
        </View>
      </FuenteMinimalContext.Provider>
    );
  }

  if (isError || !draft) {
    return (
      <FuenteMinimalContext.Provider value={interCargada}>
        <View
          style={[
            styles.minimalScreen,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <Stack.Screen options={STACK_OPTIONS} />
          <View style={styles.minimalTopBar}>
            <BotonIconoMinimal onPress={() => router.back()} label="Volver">
              <ChevronLeft size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            </BotonIconoMinimal>
            <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
              Cotización
            </TextoMinimal>
            <View style={styles.minimalTopSpacer} />
          </View>
          <View style={styles.center}>
            <TextoMinimal size={16} color={MINIMAL.servicio}>
              No encontramos esta cotización.
            </TextoMinimal>
          </View>
        </View>
      </FuenteMinimalContext.Provider>
    );
  }

  const folioLimpio = (draft.numero_publico || '').trim().replace(/^#/, '');
  const titulo = folioLimpio
    ? ( /^\d+$/.test(folioLimpio) ? `Cotización N.º ${folioLimpio}` : folioCotizacionLabel(draft.numero_publico) )
    : (draft.es_cotizacion_adicional ? 'Trabajo adicional' : `Cotización N.º ${draft.id}`);
  const pendientesPrecio = pendientesPrecioCotizacion(draft).length;
  const puedeEnviarFirme = pendientesPrecio === 0;
  const shareUrl = draft.share_url || draft.url_publica || '';

  const envioRetenido = useEnvioConDeshacer(() => enviar(tipoEnvioRef.current));

  const previewModal = (
    <VistaPreviaCotizacionClienteModal
      oscuro
      visible={previewVisible}
      cotizacionId={draft.id}
      esActualizacion={cotizacionEsActualizacion(draft)}
      tipoDocumento={tipoPreview}
      puedeEnviar={cotizacionPermiteEnviar(draft) || Boolean(draft.emision_pendiente)}
      enviando={enviando}
      onClose={() => {
        envioRetenido.cancelar();
        setPreviewVisible(false);
      }}
      onEnviar={() => envioRetenido.pedirEnvio()}
    />
  );

  // Vista minimalista para borrador: reutiliza el resultado/aclaración del cotizador
  if (draft.estado === 'borrador' && !modoEditorCompleto && verMontos) {
    return (
      <View style={styles.minimalScreen}>
        <Stack.Screen options={STACK_OPTIONS} />
        <CotizadorPasoMinimal
          visible
          tituloBarra={titulo}
          vehiculo={vehiculoMinimal}
          clienteModo="manual"
          onClienteModoChange={NOOP}
          contactoSeleccionado={null}
          onSeleccionarContacto={NOOP}
          onLimpiarContacto={NOOP}
          clienteNombre={draft.cliente_nombre || ''}
          onClienteNombreChange={NOOP}
          clienteTelefono={draft.cliente_telefono || ''}
          onClienteTelefonoChange={NOOP}
          modalidad={draft.modalidad === 'domicilio' ? 'domicilio' : 'taller'}
          onModalidadChange={NOOP}
          direccion={draft.direccion_servicio || ''}
          direccionValidada={null}
          onDireccionChange={NOOP}
          onDireccionValidadaChange={NOOP}
          servicioNombre={draft.servicio_nombre || ''}
          descripcion={draft.descripcion_problema || ''}
          onPedidoChange={NOOP}
          faseIa="idle"
          progresoIa={draft.metadata?.busqueda_web_progreso ?? null}
          cancelandoBusqueda={cancelandoBusqueda}
          creandoManual={false}
          enviando={enviando}
          ocupado={guardando || enviando || eliminando}
          errorIa={null}
          cotizacion={draft}
          shareUrl={null}
          puedeEnviar={cotizacionPermiteEnviar(draft) || Boolean(draft.emision_pendiente)}
          puedeEnviarFirme={puedeEnviarFirme}
          pendientesPrecio={pendientesPrecio}
          enviarLabel={cotizacionEsActualizacion(draft) ? 'Enviar actualización' : 'Enviar'}
          onVolverPatente={() => router.back()}
          onCerrar={() => router.back()}
          onGenerarIa={NOOP}
          onCrearEnBlanco={NOOP}
          onCancelarBusqueda={() => void cancelarBusqueda()}
          onCotizacionChange={setDraft}
          onPedirEnviar={(tipo) => pedirVistaPrevia(tipo)}
          onCompartirLink={(url, c) => {
            void compartirCotizacionPorWhatsApp(url, c || draft, { actualizada: true });
          }}
          onDescartarBorrador={eliminar}
          onAbrirEditorCompleto={() => setModoEditorCompleto(true)}
          onAbrirVistaPrevia={() => void abrirVistaPrevia()}
        />
        {previewModal}
      </View>
    );
  }

  // Vista minimalista de detalle y seguimiento para todos los demás estados
  if (!modoEditorCompleto) {
    return (
      <View style={styles.minimalScreen}>
        <Stack.Screen options={STACK_OPTIONS} />
        <DetalleCotizacionMinimal
          cotizacion={draft}
          titulo={titulo}
          guardando={guardando}
          accionLead={accionLead}
          trabajoEntregado={trabajoEntregado}
          tieneHorarioAgendado={tieneHorarioAgendado}
          onVolver={() => router.back()}
          onReenviar={() => void compartir()}
          onRecordarWhatsApp={() => void recordarWhatsApp()}
          onCopiarLink={copiarLink}
          onVerComoCliente={() => void abrirVistaPrevia()}
          onVerConversacion={() => {
            if (draft.conversation) router.push(omnichannelChatHref(draft.conversation));
          }}
          onMarcarAceptada={() => void marcarAceptada()}
          onCorregir={() => void corregirCotizacion()}
          onCerrarCaso={cerrarCaso}
          onAgendarCita={() => {
            setAgendarAbierto(true);
          }}
          onVerCita={() => {
            if (draft.cita_personal_id) {
              router.push(`/cita-agenda-personal/${draft.cita_personal_id}`);
            }
          }}
          onVerTrabajo={() => {
            if (draft.cita_ultima_id) {
              router.push(`/cita-agenda-personal/${draft.cita_ultima_id}`);
            }
          }}
          onCotizacionAdicional={() => {
            if (draft.cita_personal_id) {
              router.push(`/agregar-servicio-adicional/${draft.cita_personal_id}`);
            }
          }}
          onAbrirEditorCompleto={() => setModoEditorCompleto(true)}
        />
        <AgendarCitaMinimalSheet
          visible={agendarAbierto}
          cotizacion={draft}
          citaId={draft.cita_personal_id ?? draft.cita_origen_id ?? null}
          onClose={() => setAgendarAbierto(false)}
          onAgendada={() => {
            void refetch();
          }}
          onAbrirAgendaCompleta={(cid) => router.push(`/cita-agenda-personal/${cid}?agendar=1`)}
        />
        {previewModal}
      </View>
    );
  }

  // Editor completo clásico (siempre accesible desde ··· -> Abrir editor completo)
  const showFooter = Boolean(
    (tieneHorarioAgendado && draft.cita_personal_id)
    || draft.estado === 'borrador'
    || draft.estado === 'enviada'
    || draft.estado === 'aceptada',
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={STACK_OPTIONS} />
      <Header
        title={titulo}
        dense
        showBack
        onBackPress={() => setModoEditorCompleto(false)}
        backgroundColor={I.canvas}
        titleColor={I.ink}
        rightComponent={
          editable && draft.estado === 'borrador' ? (
            <TouchableOpacity
              onPress={eliminar}
              disabled={eliminando}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Eliminar cotización"
            >
              <Trash2 size={20} color={I.semanticDown} strokeWidth={ICON_STROKE_WIDTH} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => {
                if (editando && hayCambios) {
                  showConfirm(
                    'Descartar cambios',
                    'Se perderán los cambios que no hayas enviado al cliente.',
                    {
                      confirmText: 'Descartar',
                      onConfirm: () => {
                        if (data) setDraft({ ...data });
                        setEditando(false);
                        setModoEditorCompleto(false);
                      },
                    },
                  );
                  return;
                }
                setModoEditorCompleto(false);
              }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Cerrar editor completo"
            >
              <X size={20} color={I.ink} strokeWidth={ICON_STROKE_WIDTH} />
            </TouchableOpacity>
          )
        }
      />

      <ScrollView
        style={[hostScreenStyles.scroll, styles.scroll]}
        contentContainerStyle={[
          hostScreenStyles.scrollInner,
          styles.scrollInner,
          { paddingBottom: 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.columnaEditor}>
          {trabajoEntregado ? (
            <InstitutionalTag label="Trabajo terminado" variant="success" size="sm" />
          ) : null}
          {tieneHorarioAgendado && draft.fecha_agendada ? (
            <InstitutionalTag
              label={etiquetaAgenda(draft.fecha_agendada, draft.hora_agendada)}
              variant="success"
              size="sm"
            />
          ) : null}
          <CotizacionIaEditor
            ref={editorRef}
            cotizacion={draft}
            onChange={setDraft}
            readonly={!editable || modoVista}
            hideSendActions
            compactHeader
            onEnviarEstimacion={() => pedirVistaPrevia('estimacion')}
          />

          {draft.estado !== 'borrador' ? (
            <RegistrarCompraCard cotizacion={draft} />
          ) : null}

          {draft.estado === 'enviada' && !editando ? (
            <CotizacionEnviadaSiguientePaso cotizacion={draft} />
          ) : null}
        </View>
      </ScrollView>

      {showFooter ? (
        <View style={[styles.footer, { paddingBottom: footerBottom }]}>
          {tieneHorarioAgendado && draft.cita_personal_id ? (
            <View style={styles.footerFila}>
              <TallerPildora
                label="Ver cita"
                tono="coral"
                forma="hoja"
                onPress={() => router.push(`/cita-agenda-personal/${draft.cita_personal_id}`)}
                style={styles.footerCrece}
              />
              <TallerPildora
                label="Cotización adicional"
                tono="suave"
                forma="hoja"
                onPress={() => router.push(`/agregar-servicio-adicional/${draft.cita_personal_id}`)}
                style={styles.footerCrece}
              />
            </View>
          ) : null}

          {draft.estado === 'borrador' ? (
            <View style={styles.footerBorrador}>
              <CotizacionBorradorAcciones
                pendientesPrecio={pendientesPrecio}
                puedeEnviarFirme={puedeEnviarFirme}
                enviarFirmeLabel={cotizacionEsActualizacion(draft) ? 'Enviar actualización' : 'Enviar cotización'}
                confirmDisabled={enviando || guardando}
                sendDisabled={!cotizacionPermiteEnviar(draft) || enviando || guardando}
                loading={enviando || guardando}
                onConfirmarPrecios={() => editorRef.current?.abrirConfirmarPrecios()}
                onEnviarFirme={() => pedirVistaPrevia('cotizacion')}
              />
            </View>
          ) : null}

          {draft.estado === 'enviada' && !editando ? (
            <View style={styles.footerFila}>
              {draft.entrega_pendiente_compartir && shareUrl ? (
                <TallerPildora
                  label="Compartir por WhatsApp"
                  tono="coral"
                  forma="hoja"
                  onPress={() => void compartir()}
                  style={styles.footerCrece}
                />
              ) : null}
              <TallerPildora
                label="Corregir cotización"
                tono={draft.entrega_pendiente_compartir ? 'suave' : 'coral'}
                forma="hoja"
                loading={guardando}
                disabled={guardando}
                onPress={() => void corregirCotizacion()}
                style={styles.footerCrece}
              />
            </View>
          ) : null}

          {trabajoEntregado && draft.cita_ultima_id ? (
            <View style={styles.footerFila}>
              <TallerPildora
                label="Ver el trabajo"
                tono="suave"
                forma="hoja"
                onPress={() => router.push(`/cita-agenda-personal/${draft.cita_ultima_id}`)}
                style={styles.footerCrece}
              />
            </View>
          ) : null}

          {draft.estado === 'aceptada' && !tieneHorarioAgendado && !trabajoEntregado ? (
            <View style={styles.footerFila}>
              {draft.cita_personal_id ? (
                <TallerPildora
                  label="Agendar cita"
                  tono="coral"
                  forma="hoja"
                  onPress={() => router.push(`/cita-agenda-personal/${draft.cita_personal_id}?agendar=1`)}
                  style={styles.footerCrece}
                />
              ) : null}
              <TallerPildora
                label="Agregar ítem y avisar"
                tono="suave"
                forma="hoja"
                loading={guardando}
                disabled={guardando}
                onPress={() => void corregirCotizacion()}
                style={styles.footerCrece}
              />
              <TallerPildora
                label="El cliente no continuó"
                tono="suave"
                forma="hoja"
                onPress={cerrarCaso}
                disabled={accionLead}
                style={styles.footerCrece}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {previewModal}
    </View>
  );
}

const styles = StyleSheet.create({
  minimalScreen: {
    flex: 1,
    minHeight: 0,
    backgroundColor: MINIMAL.fondo,
  },
  minimalTopBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  minimalTopSpacer: {
    width: 44,
    height: 44,
  },
  holdWrap: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 26,
  },
  holdStage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pulsoHalo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsoPunto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MINIMAL.tinta,
  },
  holdFooter: {
    paddingBottom: 8,
  },
  btnSecMinimal: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screen: {
    flex: 1,
    minHeight: 0,
    backgroundColor: I.canvas,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.fixed.lg,
    gap: SPACING.fixed.md,
  },
  scrollInner: {
    paddingTop: SPACING.fixed.md,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  columnaEditor: {
    gap: SPACING.fixed.lg,
    alignSelf: 'stretch',
    maxWidth: '100%',
  },
  footerFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.sm,
  },
  footerCrece: {
    flex: 1,
    minWidth: 0,
  },
  footer: {
    flexShrink: 0,
    zIndex: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: I.hairline,
    backgroundColor: I.paper,
    paddingHorizontal: SPACING.fixed.lg,
    paddingTop: SPACING.fixed.sm,
    gap: SPACING.fixed.xs,
  },
  footerBorrador: {
    gap: SPACING.fixed.xs,
  },
});
