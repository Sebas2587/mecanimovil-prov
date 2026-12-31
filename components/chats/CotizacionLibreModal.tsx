import { useEnvioConDeshacer } from '@/components/estados/useEnvioConDeshacer';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Link2, Sparkles, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TallerPildora } from '@/components/taller/TallerPildora';
import { institutionalInputStyles } from '@/app/design-system/styles/institutionalInputs';
import { InstitutionalText } from '@/app/design-system/components/InstitutionalText';
import { InstitutionalSectionHeader } from '@/app/design-system/components/InstitutionalSectionHeader';
import { InstitutionalField } from '@/components/forms/InstitutionalField';
import { getChilePhoneError } from '@/components/forms/ChilePhoneField';
import ChileAddressField from '@/components/forms/ChileAddressField';
import type { ChileFormattedAddress } from '@/utils/chileAddressSearch';
import { CotizacionIaEditor, type CotizacionIaEditorHandle } from '@/components/chats/CotizacionIaEditor';
import { CotizacionBorradorAcciones } from '@/components/cotizacion/CotizacionBorradorAcciones';
import { COPY_PRECIO_TALLER, pendientesPrecioCotizacion } from '@/components/cotizacion/repuestoCerteza';
import { VistaPreviaCotizacionClienteModal } from '@/components/chats/VistaPreviaCotizacionClienteModal';
import {
  ClienteCanalPickerSection,
  type ClienteModo,
  type ContactoCanal,
} from '@/components/chats/ClienteCanalPickerSection';
import {
  VehiculoPatenteSection,
  type VehiculoPatenteState,
  VEHICULO_PATENTE_VACIO,
} from '@/components/chats/VehiculoPatenteSection';
import { PatentePasoMinimal } from '@/components/minimal/PatentePasoMinimal';
import { CotizadorPasoMinimal } from '@/components/minimal/CotizadorPasoMinimal';
import { resolverVehiculoAlSeleccionarContacto } from '@/utils/cotizadorMinimal';
import { nombreContactoAgendable } from '@/utils/nombreContactoAgendable';
import type { ChannelSlug } from '@/utils/channelVisuals';
import { channelRespondLabel } from '@/components/chats/ChannelBadge';
import { COLORS, SPACING, TYPOGRAPHY, BORDERS, SHADOWS, withOpacity } from '@/app/design-system/tokens';
import { useWebVisualViewport, webFooterBottom } from '@/hooks/useWebVisualViewport';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { showAlert, showAlertButtons, showConfirm } from '@/utils/platformAlert';
import { gateEnviarCotizacionTaller } from '@/utils/envioCotizacionTaller';
import { envioTotalBloqueado } from '@/utils/totalesCotizacion';
import { withWebLineHeight } from '@/utils/webTypography';
import {
  extraerNueveDigitosDesdeGuardado,
  normalizarTelefonoChileParaGuardar,
} from '@/utils/chilePhone';
import cotizacionCanalService, {
  cotizacionEsActualizacion,
  cotizacionPermiteEdicionCompleta,
  cotizacionPermiteEnviar,
  errorEnvioFirme,
  fusionarRepuestosEnviados,
  payloadEdicionCotizacion,
  type CotizacionCanal,
  type CotizacionPlantilla,
  type GenerarCotizacionIaPayload,
  type ProgresoBusquedaWeb,
} from '@/services/cotizacionCanalService';
import { cilindrajeEfectivo } from '@/utils/extraerCilindrajeDesdeTexto';
import {
  HINT_CLIENTE_SIN_CANAL,
  cuerpoEnvioExitoso,
  requiereEntregaManual,
  tituloEnvioExitoso,
} from '@/utils/entregaCotizacionCopy';
import {
  avisarCopiaLink,
  compartirCotizacionPorWhatsApp,
  ofrecerEntregaCotizacionEnviada,
} from '@/utils/ofrecerEntregaCotizacion';
import { esErrorCuota, mensajeCuotaError } from '@/utils/cuotaError';
import { UpsellCuotaModal } from '@/components/suscripciones/UpsellCuotaModal';
import { useCotizacionPlantillasQuery } from '@/hooks/useCotizacionPlantillasQuery';
import { CotizacionIaProgreso } from '@/components/chats/CotizacionIaProgreso';
import {
  busquedaWebPendiente,
  esperarPreciosYReintentarSiFaltan,
  resumenPreciosRepuestos,
} from '@/utils/cotizacionPreciosWeb';

function suggestTelefono(channel: ChannelSlug | undefined, phone: string | null | undefined): string {
  if (!phone?.trim()) return '';
  if (channel === 'whatsapp') {
    return extraerNueveDigitosDesdeGuardado(phone);
  }
  return '';
}

const MODALIDAD_TABS = [
  { key: 'taller' as const, label: 'En taller' },
  { key: 'domicilio' as const, label: 'A domicilio' },
];

function extractApiError(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const data = (error as { response?: { data?: unknown } }).response?.data;
    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') {
      const first = Object.values(data as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
      if (typeof first === 'string') return first;
    }
  }
  return fallback;
}

const I = COLORS.institutional;
const SHEET_TITLE = withWebLineHeight(TYPOGRAPHY.styles.h3);
const SHEET_SUBTITLE = withWebLineHeight(TYPOGRAPHY.styles.caption);

type Props = {
  visible: boolean;
  onClose: () => void;
  onEnviada?: () => void;
  /** Prefill desde chat omnicanal */
  conversationId?: string;
  channel?: ChannelSlug;
  contactName?: string;
  contactPhone?: string | null;
  channelDisconnectedReason?: string | null;
  /** Ventana de 24 h cerrada (WhatsApp / IG / Messenger). No bloquea cotizar. */
  channelWindowClosedReason?: string | null;
  /** Bloque 2 minimalista: abre primero el paso de lectura de patente en estilo oscuro. */
  pasoPatenteMinimal?: boolean;
  /** v7: patente cargada desde la ficha del vehículo. */
  patenteInicial?: string;
};

export function CotizacionLibreModal({
  visible,
  onClose,
  onEnviada,
  conversationId: conversationIdProp,
  channel,
  contactName = '',
  contactPhone = null,
  channelDisconnectedReason = null,
  channelWindowClosedReason = null,
  pasoPatenteMinimal = false,
  patenteInicial = '',
}: Props) {
  const insets = useSafeAreaInsets();
  const webViewport = useWebVisualViewport();
  const { width: viewportWidth } = useWindowDimensions();
  const footerBottom = webFooterBottom(webViewport, insets.bottom, SPACING.md);
  const footerApilado = webViewport.touch || viewportWidth < 520;
  const [footerHeight, setFooterHeight] = useState(128);

  const [clienteModo, setClienteModo] = useState<ClienteModo>(conversationIdProp ? 'mensajes' : 'manual');
  const [contactoSeleccionado, setContactoSeleccionado] = useState<ContactoCanal | null>(null);
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');

  const [pasoActual, setPasoActual] = useState<'patente' | 'formulario'>(
    pasoPatenteMinimal ? 'patente' : 'formulario',
  );
  const [usarEditorCompleto, setUsarEditorCompleto] = useState(false);
  const [vehiculo, setVehiculo] = useState<VehiculoPatenteState>(VEHICULO_PATENTE_VACIO);
  const [patenteDesdeChat, setPatenteDesdeChat] = useState<{ patente: string; nonce: number } | null>(null);
  const [servicioNombre, setServicioNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [modalidad, setModalidad] = useState<'taller' | 'domicilio'>('taller');
  const [direccion, setDireccion] = useState('');
  const [direccionValidada, setDireccionValidada] = useState<ChileFormattedAddress | null>(null);
  const [buscandoPatente, setBuscandoPatente] = useState(false);
  const [patenteHint, setPatenteHint] = useState<string | null>(null);
  const [generandoIa, setGenerandoIa] = useState(false);
  const [creandoManual, setCreandoManual] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [descartando, setDescartando] = useState(false);
  const [upsellCuota, setUpsellCuota] = useState<{ visible: boolean; mensaje: string }>({
    visible: false,
    mensaje: '',
  });
  const [errorIa, setErrorIa] = useState<string | null>(null);
  const [cotizacion, setCotizacion] = useState<CotizacionCanal | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [tipoPreview, setTipoPreview] = useState<'estimacion' | 'cotizacion'>('cotizacion');
  const editorRef = useRef<CotizacionIaEditorHandle>(null);
  const tipoEnvioRef = useRef<'estimacion' | 'cotizacion'>('cotizacion');
  const persistSeqRef = useRef(0);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRef = useRef<CotizacionCanal | null>(null);
  const [faseIa, setFaseIa] = useState<'idle' | 'generando' | 'precios' | 'listo'>('idle');
  const [progresoIa, setProgresoIa] = useState<ProgresoBusquedaWeb | null>(null);
  const [cancelandoBusqueda, setCancelandoBusqueda] = useState(false);
  const cancelBusquedaRef = useRef(false);

  const conversationId = contactoSeleccionado?.conversationId ?? (
    conversationIdProp ? parseInt(conversationIdProp, 10) : null
  );
  const esEnvioCanal = Boolean(contactoSeleccionado?.conversationId ?? conversationIdProp);

  const sheetSubtitle = useMemo(() => {
    if (esEnvioCanal) {
      const label = channel ? channelRespondLabel(channel) : 'mensajes';
      return `Se enviará al cliente por ${label}`;
    }
    return 'Link público para compartir, o elige un cliente de tus mensajes';
  }, [esEnvioCanal, channel]);

  const vehiculoPayload = useMemo(
    () => ({
      marca: vehiculo.marca.trim(),
      modelo: vehiculo.modelo.trim(),
      patente: vehiculo.patente.trim().toUpperCase(),
      anio: vehiculo.anio.trim() ? parseInt(vehiculo.anio.trim(), 10) : undefined,
      cilindraje: cilindrajeEfectivo(vehiculo.cilindraje, vehiculo.marca, vehiculo.modelo),
      vin: vehiculo.vin.trim().toUpperCase(),
    }),
    [vehiculo],
  );

  const filtroPlantillas = useMemo(() => {
    if (!vehiculoPayload.marca || !vehiculoPayload.modelo) return null;
    return {
      marca: vehiculoPayload.marca,
      modelo: vehiculoPayload.modelo,
      cilindraje: vehiculoPayload.cilindraje || undefined,
    };
  }, [vehiculoPayload.marca, vehiculoPayload.modelo, vehiculoPayload.cilindraje]);

  const { plantillas: plantillasVehiculo } = useCotizacionPlantillasQuery(
    filtroPlantillas,
    Boolean(visible && filtroPlantillas && !cotizacion),
  );

  const plantillasSugeridas = useMemo(() => {
    if (!plantillasVehiculo.length) return [] as CotizacionPlantilla[];
    const servTokens = new Set(
      servicioNombre
        .toLowerCase()
        .split(/[^a-záéíóúñ0-9]+/i)
        .filter((t) => t.length > 2),
    );
    const scored = plantillasVehiculo.map((p) => {
      const nombre = (p.servicio_nombre || p.titulo || '').toLowerCase();
      let score = 0;
      if (servTokens.size) {
        for (const t of servTokens) {
          if (nombre.includes(t)) score += 1;
        }
      }
      if (p.aprendizaje_auto) score += 0.25;
      return { p, score };
    });
    scored.sort((a, b) => b.score - a.score || b.p.uso_count - a.p.uso_count);
    return scored.map((s) => s.p);
  }, [plantillasVehiculo, servicioNombre]);

  const resetForm = useCallback(() => {
    setPasoActual(pasoPatenteMinimal ? 'patente' : 'formulario');
    setUsarEditorCompleto(false);
    setClienteModo(conversationIdProp ? 'mensajes' : 'manual');
    setContactoSeleccionado(null);
    setClienteNombre('');
    setClienteTelefono('');
    setVehiculo(VEHICULO_PATENTE_VACIO);
    setPatenteDesdeChat(null);
    setServicioNombre('');
    setDescripcion('');
    setModalidad('taller');
    setDireccion('');
    setDireccionValidada(null);
    setPatenteHint(null);
    setErrorIa(null);
    setGenerandoIa(false);
    setFaseIa('idle');
    setProgresoIa(null);
    setCreandoManual(false);
    setCotizacion(null);
    setShareUrl(null);
    setPreviewVisible(false);
  }, [conversationIdProp, pasoPatenteMinimal]);

  useEffect(() => {
    if (!visible) {
      resetForm();
      return;
    }
    const nombre = nombreContactoAgendable(contactName);
    const telefono = suggestTelefono(channel, contactPhone);
    setClienteNombre(nombre);
    setClienteTelefono(telefono);
    if (patenteInicial.trim()) {
      setVehiculo({ ...VEHICULO_PATENTE_VACIO, patente: patenteInicial.trim().toUpperCase() });
    }
    if (conversationIdProp) {
      const id = parseInt(conversationIdProp, 10);
      if (!Number.isNaN(id)) {
        setClienteModo('mensajes');
        setContactoSeleccionado({
          conversationId: id,
          nombre: nombre || '',
          telefono: telefono || null,
          canal: (channel || 'whatsapp') as ChannelSlug,
        });
      }
    }
  }, [visible, conversationIdProp, contactName, contactPhone, channel, resetForm, patenteInicial]);

  const cerrarModal = useCallback(() => {
    resetForm();
    onClose();
  }, [onClose, resetForm]);

  const descartarBorrador = useCallback(async (id: number) => {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    persistSeqRef.current += 1;
    setDescartando(true);
    try {
      await cotizacionCanalService.cancelar(id);
    } catch {
      showAlert(
        'No se pudo descartar',
        'El borrador puede seguir en Por revisar. Ábrelo y elimínalo desde el detalle.',
      );
    } finally {
      setDescartando(false);
    }
    onEnviada?.();
  }, [onEnviada]);

  const handleClose = useCallback(() => {
    if (persistTimerRef.current) {
      clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const actual = draftRef.current || cotizacion;
    if (actual?.id) {
      onEnviada?.();
    }
    cerrarModal();
  }, [cerrarModal, cotizacion, onEnviada]);

  const handleDescartarBorrador = useCallback(() => {
    const actual = draftRef.current || cotizacion;
    if (!actual?.id || actual.estado !== 'borrador') {
      handleClose();
      return;
    }
    showConfirm(
      '¿Descartar este borrador?',
      'Se elimina de Por revisar. Esta acción no se puede deshacer.',
      {
        confirmText: 'Descartar',
        cancelText: 'Seguir editando',
        onConfirm: async () => {
          await descartarBorrador(actual.id);
          cerrarModal();
        },
      },
    );
  }, [cerrarModal, cotizacion, descartarBorrador, handleClose]);

  const seleccionarContacto = useCallback((c: ContactoCanal) => {
    setContactoSeleccionado(c);
    setClienteNombre(nombreContactoAgendable(c.nombre));
    setClienteTelefono(c.telefono || '');
    setErrorIa(null);
    setVehiculo((prev) => {
      const res = resolverVehiculoAlSeleccionarContacto(prev, c.patente);
      setPatenteDesdeChat(res.patenteDesdeChat ? { patente: res.patenteDesdeChat, nonce: Date.now() } : null);
      return res.vehiculo;
    });
  }, []);

  const limpiarContacto = useCallback(() => {
    setContactoSeleccionado(null);
  }, []);

  const nombreClienteEfectivo = useMemo(() => {
    if (clienteModo === 'mensajes' && contactoSeleccionado) {
      const fromContact = nombreContactoAgendable(contactoSeleccionado.nombre);
      const manual = clienteNombre.trim();
      return nombreContactoAgendable(fromContact || manual);
    }
    return nombreContactoAgendable(clienteNombre);
  }, [clienteModo, contactoSeleccionado, clienteNombre]);

  const telefonoClienteEfectivo = useMemo(() => {
    if (clienteModo === 'mensajes' && contactoSeleccionado) {
      return contactoSeleccionado.telefono || '';
    }
    const digits = extraerNueveDigitosDesdeGuardado(clienteTelefono);
    if (!digits) return '';
    return normalizarTelefonoChileParaGuardar(clienteTelefono);
  }, [clienteModo, contactoSeleccionado, clienteTelefono]);

  const validarAntesGenerar = useCallback((): string | null => {
    if (!vehiculo.marca.trim() || !vehiculo.modelo.trim()) {
      return 'Completa los datos del vehículo (patente o marca y modelo).';
    }
    if (!servicioNombre.trim()) return 'Ingresa el nombre del servicio.';
    if (!pasoPatenteMinimal) {
      if (clienteModo === 'mensajes' && !contactoSeleccionado) {
        return 'Elige un cliente de tus mensajes o cambia a “Cliente nuevo”.';
      }
      if (!nombreClienteEfectivo) return 'Ingresa el nombre del cliente.';
      if (clienteModo === 'manual') {
        const telErr = getChilePhoneError(
          extraerNueveDigitosDesdeGuardado(clienteTelefono),
          false,
        );
        if (telErr) return telErr;
      }
      if (modalidad === 'domicilio') {
        if (!direccion.trim()) return 'Ingresa la dirección para servicio a domicilio.';
        if (!direccionValidada) {
          return 'Selecciona una dirección válida de la lista de sugerencias.';
        }
      }
    }
    return null;
  }, [
    pasoPatenteMinimal,
    clienteModo,
    contactoSeleccionado,
    nombreClienteEfectivo,
    clienteTelefono,
    vehiculo,
    servicioNombre,
    modalidad,
    direccion,
    direccionValidada,
  ]);

  const handleGuardarClienteYModalidad = useCallback(
    async (overrides?: {
      modalidad?: 'taller' | 'domicilio';
      direccion?: string;
    }): Promise<CotizacionCanal | null> => {
      const actual = draftRef.current || cotizacion;
      if (!actual?.id) return null;
      const nextModalidad = overrides?.modalidad ?? modalidad;
      const nextDir = (
        overrides?.direccion ?? (nextModalidad === 'domicilio' ? (direccionValidada?.line ?? direccion) : '')
      ).trim();
      try {
        const updated = await cotizacionCanalService.actualizar(actual.id, {
          conversation_id: clienteModo === 'mensajes' && conversationId != null ? conversationId : null,
          cliente_nombre: nombreClienteEfectivo,
          cliente_telefono: telefonoClienteEfectivo,
          modalidad: nextModalidad,
          direccion_servicio: nextModalidad === 'domicilio' ? nextDir : '',
        });
        setCotizacion(updated);
        draftRef.current = updated;
        return updated;
      } catch (err) {
        setErrorIa(extractApiError(err, 'No se pudieron guardar los datos del cliente.'));
        return null;
      }
    },
    [
      cotizacion,
      clienteModo,
      conversationId,
      nombreClienteEfectivo,
      telefonoClienteEfectivo,
      modalidad,
      direccion,
      direccionValidada,
    ],
  );

  const payloadIntake = useCallback((): GenerarCotizacionIaPayload => ({
    conversation_id:
      clienteModo === 'mensajes' && conversationId != null ? conversationId : null,
    cliente_nombre: nombreClienteEfectivo,
    cliente_telefono: telefonoClienteEfectivo,
    servicio_nombre: servicioNombre.trim(),
    descripcion_problema: descripcion.trim(),
    modalidad,
    direccion_servicio:
      modalidad === 'domicilio'
        ? (direccionValidada?.line ?? direccion).trim()
        : '',
    vehiculo: vehiculoPayload,
  }), [
    clienteModo,
    conversationId,
    nombreClienteEfectivo,
    telefonoClienteEfectivo,
    servicioNombre,
    descripcion,
    modalidad,
    direccion,
    direccionValidada,
    vehiculoPayload,
  ]);

  const handleCrearBorrador = useCallback(async () => {
    const err = validarAntesGenerar();
    if (err) {
      setErrorIa(err);
      return;
    }
    setErrorIa(null);
    setCreandoManual(true);
    try {
      const res = await cotizacionCanalService.crearBorrador(payloadIntake());
      if (!res.cotizacion) {
        setErrorIa('No se pudo crear la cotización.');
        return;
      }
      setCotizacion(res.cotizacion);
    } catch (err) {
      setErrorIa(extractApiError(err, 'Error al crear la cotización. Intenta de nuevo.'));
    } finally {
      setCreandoManual(false);
    }
  }, [validarAntesGenerar, payloadIntake]);

  const handleGenerarIa = useCallback(async (plantillaId?: number) => {
    const err = validarAntesGenerar();
    if (err) {
      setErrorIa(err);
      return;
    }
    setErrorIa(null);
    cancelBusquedaRef.current = false;
    setCancelandoBusqueda(false);
    setGenerandoIa(true);
    setFaseIa('generando');
    setProgresoIa(null);
    try {
      const res = await cotizacionCanalService.generarIa({
        ...payloadIntake(),
        ...(plantillaId ? { plantilla_id: plantillaId } : {}),
      });
      if (!res.disponible || !res.cotizacion) {
        setErrorIa(res.error || 'No se pudo generar la cotización con IA.');
        return;
      }
      let lista = res.cotizacion;
      draftRef.current = lista;
      if (cancelBusquedaRef.current && lista.id) {
        try {
          lista = await cotizacionCanalService.cancelarBusqueda(lista.id);
        } catch {
          setErrorIa('No se pudo cancelar la búsqueda.');
        }
        setCotizacion(lista);
        draftRef.current = lista;
        return;
      }
      const hayQueEsperarPrecios = Boolean(
        lista.id
        && (busquedaWebPendiente(lista) || resumenPreciosRepuestos(lista).sinTienda > 0),
      );
      if (hayQueEsperarPrecios && busquedaWebPendiente(lista)) {
        // Segundo plano: muestra ya el resultado; la pantalla consulta el avance
        // y aplica el resultado sola, mostrando «Seguimos buscando…».
        setFaseIa('listo');
        setCotizacion(lista);
        draftRef.current = lista;
        return;
      }
      if (hayQueEsperarPrecios) {
        setFaseIa('precios');
        setProgresoIa(lista.metadata?.busqueda_web_progreso || null);
        lista = await esperarPreciosYReintentarSiFaltan(lista, {
          onTick: (cot) => setProgresoIa(cot.metadata?.busqueda_web_progreso || null),
          shouldStop: () => cancelBusquedaRef.current,
        });
        if (cancelBusquedaRef.current) {
          setCotizacion(lista);
          draftRef.current = lista;
          return;
        }
      }
      setFaseIa('listo');
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 800);
      });
      setCotizacion(lista);
      draftRef.current = lista;
      if (res.desde_plantilla && lista.servicio_nombre) {
        setServicioNombre(lista.servicio_nombre);
      }
    } catch (err) {
      if (esErrorCuota(err)) {
        setUpsellCuota({ visible: true, mensaje: mensajeCuotaError(err) });
        return;
      }
      const ax = err as {
        code?: string;
        message?: string;
        response?: { status?: number; data?: { error?: string; detail?: string } };
      };
      const timedOut =
        ax?.code === 'ECONNABORTED'
        || (typeof ax?.message === 'string' && ax.message.toLowerCase().includes('timeout'));
      const serverMsg = ax?.response?.data?.error || ax?.response?.data?.detail;
      setErrorIa(
        timedOut
          ? 'La generación tardó demasiado. Espera unos segundos y vuelve a intentar; no pulses varias veces seguidas.'
          : (typeof serverMsg === 'string' && serverMsg.trim())
            ? serverMsg
            : plantillaId
              ? 'Error al aplicar la plantilla. Intenta de nuevo.'
              : 'Error al generar cotización. Intenta de nuevo.',
      );
    } finally {
      setGenerandoIa(false);
      setFaseIa('idle');
      setProgresoIa(null);
    }
  }, [validarAntesGenerar, payloadIntake]);

  const handleCancelarBusqueda = useCallback(async () => {
    cancelBusquedaRef.current = true;
    setCancelandoBusqueda(true);
    const id = draftRef.current?.id;
    if (!id) return;
    try {
      const cortada = await cotizacionCanalService.cancelarBusqueda(id);
      setCotizacion(cortada);
      draftRef.current = cortada;
      setGenerandoIa(false);
      setFaseIa('idle');
      setProgresoIa(null);
    } catch {
      cancelBusquedaRef.current = false;
      setErrorIa('No se pudo cancelar la búsqueda.');
    } finally {
      setCancelandoBusqueda(false);
    }
  }, []);

  useEffect(() => {
    draftRef.current = cotizacion;
  }, [cotizacion]);

  const handleUsarPlantilla = useCallback(
    (plantilla: CotizacionPlantilla) => {
      const serv = (plantilla.servicio_nombre || '').trim();
      if (serv && !servicioNombre.trim()) {
        setServicioNombre(serv);
      }
      void handleGenerarIa(plantilla.id);
    },
    [handleGenerarIa, servicioNombre],
  );

  const payloadEdicion = useCallback((next: CotizacionCanal) => payloadEdicionCotizacion(next), []);

  const ejecutarPersist = useCallback(async (next: CotizacionCanal, seq: number) => {
    if (!cotizacionPermiteEdicionCompleta(next) || !next.id) return next;
    try {
      const patch = payloadEdicion(next);
      const saved = await cotizacionCanalService.actualizar(next.id, patch);
      if (seq !== persistSeqRef.current) {
        return draftRef.current || next;
      }
      let merged = next;
      setCotizacion((prev) => {
        merged = {
          ...saved,
          repuestos: fusionarRepuestosEnviados(
            prev?.repuestos ?? next.repuestos,
            saved.repuestos,
          ),
          mano_obra_lineas: prev?.mano_obra_lineas ?? saved.mano_obra_lineas,
        };
        draftRef.current = merged;
        return merged;
      });
      return merged;
    } catch {
      return next;
    }
  }, [payloadEdicion]);

  const persistirCotizacion = useCallback(async (next: CotizacionCanal, immediate = false) => {
    setCotizacion(next);
    draftRef.current = next;
    if (!cotizacionPermiteEdicionCompleta(next) || !next.id) return next;

    const seq = ++persistSeqRef.current;
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);

    if (immediate) {
      return ejecutarPersist(next, seq);
    }

    return new Promise<CotizacionCanal>((resolve) => {
      persistTimerRef.current = setTimeout(async () => {
        const result = await ejecutarPersist(draftRef.current || next, seq);
        resolve(result);
      }, 600);
    });
  }, [ejecutarPersist]);

  const compartirLink = useCallback(async (url: string, cot?: CotizacionCanal | null) => {
    const fuente = cot || cotizacion;
    if (!fuente) {
      await avisarCopiaLink(url);
      return;
    }
    await compartirCotizacionPorWhatsApp(url, fuente, {
      actualizada: Boolean(fuente.numero_publico),
    });
  }, [cotizacion]);

  const abrirVistaPrevia = useCallback(async (tipo?: 'estimacion' | 'cotizacion') => {
    const fuente = draftRef.current || cotizacion;
    if (!fuente?.id || !cotizacionPermiteEnviar(fuente)) return;
    const nextTipo = tipo
      || (fuente.puede_enviar_firme ? 'cotizacion' : 'estimacion');
    tipoEnvioRef.current = nextTipo;
    setTipoPreview(nextTipo);
    setErrorIa(null);
    try {
      await persistirCotizacion(fuente, true);
      setPreviewVisible(true);
    } catch (err) {
      setErrorIa(extractApiError(err, 'No se pudo armar la vista previa.'));
    }
  }, [cotizacion, persistirCotizacion]);

  const pedirVistaPrevia = useCallback((tipo?: 'estimacion' | 'cotizacion') => {
    const fuente = draftRef.current || cotizacion;
    if (!fuente) return;
    gateEnviarCotizacionTaller(fuente, () => abrirVistaPrevia(tipo));
  }, [cotizacion, abrirVistaPrevia]);

  const handleEnviar = useCallback(async (tipo?: 'estimacion' | 'cotizacion') => {
    const fuente = draftRef.current || cotizacion;
    if (!fuente?.id || !cotizacionPermiteEnviar(fuente)) return;
    const bloqueo = envioTotalBloqueado(fuente);
    if (bloqueo) {
      showAlert('Total incompleto', bloqueo);
      return;
    }
    const tipoDoc = tipo || tipoEnvioRef.current;
    tipoEnvioRef.current = tipoDoc;
    setEnviando(true);
    setErrorIa(null);
    try {
      const eraUpdate = Boolean(fuente.numero_publico);
      const saved = await persistirCotizacion(fuente, true);
      const res = await cotizacionCanalService.enviar(saved.id, tipoDoc);
      const url = res.share_url || res.cotizacion.share_url || res.cotizacion.url_publica || null;
      setCotizacion(res.cotizacion);
      draftRef.current = res.cotizacion;
      setShareUrl(url);
      setPreviewVisible(false);
      onEnviada?.();
      const entrega = res.entrega_via || res.cotizacion.metadata?.entrega_canal;
      const cotEnviada = res.cotizacion;
      const folio = cotEnviada.numero_publico;
      const entregaManual = requiereEntregaManual({
        entregaVia: entrega,
        esLibre: Boolean(cotEnviada.es_libre) || !cotEnviada.conversation,
        conversationId: cotEnviada.conversation,
        channelDisconnected: Boolean(channelDisconnectedReason),
        channelWindowClosed: Boolean(channelWindowClosedReason),
      });
      if (entregaManual && url) {
        ofrecerEntregaCotizacionEnviada({
          url,
          cotizacion: cotEnviada,
          titulo: tituloEnvioExitoso(folio, { actualizada: eraUpdate }),
          cuerpo: cuerpoEnvioExitoso({
            entregaVia: entrega || 'link_publico',
            numeroPublico: folio,
            channelDisconnected: Boolean(channelDisconnectedReason),
            esLibre: Boolean(cotEnviada.es_libre) || !cotEnviada.conversation,
            tieneTelefono: Boolean(cotEnviada.cliente_telefono?.trim()),
            actualizada: eraUpdate,
          }),
          actualizada: eraUpdate,
          esLibre: Boolean(cotEnviada.es_libre) || !cotEnviada.conversation,
          channelDisconnected: Boolean(channelDisconnectedReason),
        });
      } else if (res.cotizacion.conversation || res.message_id) {
        showAlert(
          tituloEnvioExitoso(folio, { actualizada: eraUpdate }),
          cuerpoEnvioExitoso({
            entregaVia: entrega || 'sesion_meta',
            numeroPublico: folio,
            actualizada: eraUpdate,
          }),
        );
      } else if (url) {
        ofrecerEntregaCotizacionEnviada({
          url,
          cotizacion: cotEnviada,
          actualizada: eraUpdate,
          esLibre: true,
        });
      } else {
        showAlert(
          tituloEnvioExitoso(folio, { actualizada: eraUpdate }),
          cuerpoEnvioExitoso({
            numeroPublico: folio,
            esLibre: true,
            actualizada: eraUpdate,
          }),
        );
      }
    } catch (err) {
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
      setErrorIa(extractApiError(err, 'No se pudo enviar la cotización.'));
    } finally {
      setEnviando(false);
    }
  }, [cotizacion, persistirCotizacion, onEnviada, channelDisconnectedReason, channelWindowClosedReason]);

  const ocupado = generandoIa || creandoManual || enviando || descartando;

  const enviarLabel = esEnvioCanal || Boolean(cotizacion?.conversation)
    ? 'Enviar cotización'
    : 'Generar link y compartir';

  const puedeEnviar = Boolean(
    cotizacion
    && cotizacionPermiteEnviar(cotizacion),
  );

  const pendientesPrecio = cotizacion
    ? pendientesPrecioCotizacion(cotizacion).length
    : 0;
  const puedeEnviarFirme = pendientesPrecio === 0;

  const envioRetenido = useEnvioConDeshacer(() => handleEnviar(tipoEnvioRef.current));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      {pasoPatenteMinimal && pasoActual === 'patente' && !cotizacion && faseIa === 'idle' ? (
        <PatentePasoMinimal
          key={patenteInicial ? 'inicial-' + patenteInicial + '-' + vehiculo.patente : 'sin-inicial'}
          value={vehiculo}
          onChange={setVehiculo}
          onCerrar={handleClose}
          onContinuar={() => setPasoActual('formulario')}
          onCuotaError={(mensaje) => setUpsellCuota({ visible: true, mensaje })}
        />
      ) : pasoPatenteMinimal && !usarEditorCompleto ? (
        <CotizadorPasoMinimal
          visible={visible}
          vehiculo={vehiculo}
          clienteModo={clienteModo}
          onClienteModoChange={(modo) => {
            setClienteModo(modo);
            setErrorIa(null);
          }}
          contactoSeleccionado={contactoSeleccionado}
          onSeleccionarContacto={seleccionarContacto}
          onLimpiarContacto={limpiarContacto}
          clienteNombre={clienteNombre}
          onClienteNombreChange={setClienteNombre}
          clienteTelefono={clienteTelefono}
          onClienteTelefonoChange={setClienteTelefono}
          modalidad={modalidad}
          onModalidadChange={setModalidad}
          direccion={direccion}
          direccionValidada={direccionValidada}
          onDireccionChange={setDireccion}
          onDireccionValidadaChange={setDireccionValidada}
          servicioNombre={servicioNombre}
          descripcion={descripcion}
          onPedidoChange={(serv, desc) => {
            setServicioNombre(serv);
            setDescripcion(desc);
            setErrorIa(null);
          }}
          faseIa={faseIa}
          progresoIa={progresoIa}
          cancelandoBusqueda={cancelandoBusqueda}
          creandoManual={creandoManual}
          enviando={enviando}
          ocupado={ocupado}
          errorIa={errorIa}
          cotizacion={cotizacion}
          shareUrl={shareUrl}
          puedeEnviar={puedeEnviar}
          puedeEnviarFirme={puedeEnviarFirme}
          pendientesPrecio={pendientesPrecio}
          enviarLabel={enviarLabel}
          onVolverPatente={() => setPasoActual('patente')}
          onCerrar={handleClose}
          onGenerarIa={() => void handleGenerarIa()}
          onCrearEnBlanco={() => void handleCrearBorrador()}
          onCancelarBusqueda={() => void handleCancelarBusqueda()}
          onCotizacionChange={(next) => void persistirCotizacion(next)}
          onGuardarClienteYModalidad={handleGuardarClienteYModalidad}
          onPedirEnviar={(tipo) => pedirVistaPrevia(tipo)}
          onCompartirLink={(url, cot) => void compartirLink(url, cot)}
          onDescartarBorrador={handleDescartarBorrador}
          onAbrirEditorCompleto={() => setUsarEditorCompleto(true)}
          onAbrirVistaPrevia={() => void abrirVistaPrevia('cotizacion')}
          sugerenciasServicio={plantillasSugeridas
            .map((pl) => (pl.servicio_nombre || pl.titulo || '').trim())
            .filter(Boolean)}
        />
      ) : (
      <View style={styles.overlay} pointerEvents="box-none">
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrimHit]}
          onPress={() => {
            if (!ocupado) handleClose();
          }}
          accessibilityRole="button"
          accessibilityLabel="Cerrar cotización"
        >
          {Platform.OS === 'web' ? (
            <View style={[StyleSheet.absoluteFill, styles.scrim]} />
          ) : (
            <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
          )}
        </Pressable>
        <View
          style={[
            styles.panel,
            {
              marginTop: Math.max(insets.top, 12) + 8,
              marginBottom: Math.max(insets.bottom, 12),
            },
          ]}
          pointerEvents="auto"
          onStartShouldSetResponder={() => true}
        >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
          keyboardVerticalOffset={0}
        >
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleClose}
              disabled={ocupado}
              style={styles.closeBtn}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <X size={16} color={I.ink} strokeWidth={ICON_STROKE_WIDTH} />
            </TouchableOpacity>
            <View style={styles.headerText}>
              <Text style={styles.title} numberOfLines={1}>
                {(cotizacion?.servicio_nombre || '').trim() || 'Nueva cotización'}
              </Text>
              <Text style={styles.subtitle} numberOfLines={2}>{sheetSubtitle}</Text>
            </View>
            {pasoPatenteMinimal && usarEditorCompleto ? (
              <TouchableOpacity
                onPress={() => setUsarEditorCompleto(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Volver a vista simple"
                testID="cotizacion-volver-vista-simple"
              >
                <InstitutionalText role="captionBold" color="ink">
                  Vista simple
                </InstitutionalText>
              </TouchableOpacity>
            ) : (
              <View style={styles.closeSpacer} />
            )}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              {
                paddingBottom: footerHeight + SPACING.fixed.lg,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {!cotizacion && faseIa !== 'idle' ? (
              <CotizacionIaProgreso
                fase={faseIa === 'listo' ? 'listo' : faseIa === 'precios' ? 'precios' : 'generando'}
                progreso={progresoIa}
                onCancel={() => { void handleCancelarBusqueda(); }}
                cancelando={cancelandoBusqueda}
              />
            ) : !cotizacion ? (
              <>
                <InstitutionalSectionHeader title="Cliente" style={styles.sectionTitle} />
                <View style={styles.section}>
                  <ClienteCanalPickerSection
                    enabled={visible}
                    clienteModo={clienteModo}
                    onClienteModoChange={(modo) => {
                      setClienteModo(modo);
                      setErrorIa(null);
                    }}
                    contactoSeleccionado={contactoSeleccionado}
                    onSeleccionarContacto={seleccionarContacto}
                    onLimpiarContacto={limpiarContacto}
                    clienteNombre={clienteNombre}
                    onClienteNombreChange={setClienteNombre}
                    clienteTelefono={clienteTelefono}
                    onClienteTelefonoChange={setClienteTelefono}
                    telefonoHint="Opcional. 9 dígitos, empieza en 9."
                    manualFooterHint={HINT_CLIENTE_SIN_CANAL}
                    contextoChat={Boolean(conversationIdProp)}
                    patenteActual={vehiculo.patente}
                    onUsarPatente={(patente, datos) => {
                      setVehiculo({
                        ...VEHICULO_PATENTE_VACIO,
                        patente,
                        marca: datos?.marca || '',
                        modelo: datos?.modelo || '',
                        anio: datos?.anio || '',
                        cilindraje: datos?.cilindraje || '',
                      });
                      setPatenteDesdeChat({ patente, nonce: Date.now() });
                    }}
                  />
                </View>

                <InstitutionalSectionHeader title="Vehículo" style={styles.sectionTitle} />
                <View style={styles.section}>
                  <VehiculoPatenteSection
                    value={vehiculo}
                    onChange={setVehiculo}
                    buscandoPatente={buscandoPatente}
                    onBuscandoPatenteChange={setBuscandoPatente}
                    patenteHint={patenteHint}
                    onPatenteHintChange={setPatenteHint}
                    onCuotaError={(mensaje) => setUpsellCuota({ visible: true, mensaje })}
                    resumenVariant="compact"
                    stripNonAlphanumeric
                    plantillasModelo={plantillasSugeridas}
                    onUsarPlantilla={handleUsarPlantilla}
                    accionesDisabled={ocupado}
                    lookupRequest={patenteDesdeChat}
                  />
                </View>

                <InstitutionalSectionHeader title="Servicio" style={styles.sectionTitle} />
                <View style={styles.section}>
                  <View style={styles.choiceBlock}>
                    <InstitutionalText role="captionBold" color="ink">
                      1. Lugar del servicio
                    </InstitutionalText>
                    <InstitutionalText role="caption" color="muted">
                      ¿Dónde se realizará el trabajo?
                    </InstitutionalText>
                    <View style={styles.chips}>
                      {MODALIDAD_TABS.map((tab) => {
                        const active = modalidad === tab.key;
                        return (
                          <TouchableOpacity
                            key={tab.key}
                            style={[styles.chip, active && styles.chipOn]}
                            onPress={() => {
                              setModalidad(tab.key);
                              if (tab.key === 'taller') {
                                setDireccion('');
                                setDireccionValidada(null);
                              }
                            }}
                            activeOpacity={0.8}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                          >
                            <InstitutionalText
                              role="captionBold"
                              color={active ? I.onDark : I.ink}
                            >
                              {tab.label}
                            </InstitutionalText>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {modalidad === 'domicilio' ? (
                      <ChileAddressField
                        label="Comuna o dirección del cliente *"
                        hint="Para cotizar basta con comuna verificada; puedes usar dirección completa si la tienes."
                        acceptLevel="comuna"
                        value={direccion}
                        validated={direccionValidada}
                        onChangeText={setDireccion}
                        onValidatedChange={setDireccionValidada}
                        placeholder="Ej: Providencia o Av. Providencia 1200, Providencia"
                      />
                    ) : null}
                  </View>

                  <View style={styles.choiceBlockSeparated}>
                    <InstitutionalText role="captionBold" color="ink">
                      2. Qué cotizar
                    </InstitutionalText>
                    <InstitutionalField
                      label="Nombre del servicio *"
                      value={servicioNombre}
                      onChangeText={setServicioNombre}
                      placeholder="Ej. Cambio de aceite y filtros"
                      inputStyle={institutionalInputStyles.inputSheet}
                    />
                    <InstitutionalField
                      label="Detalle del problema"
                      value={descripcion}
                      onChangeText={setDescripcion}
                      placeholder="Opcional"
                      multiline
                      inputStyle={institutionalInputStyles.inputSheet}
                    />
                  </View>
                </View>

                {errorIa ? <Text style={styles.errorBanner}>{errorIa}</Text> : null}
              </>
            ) : (
              <>
                <CotizacionIaEditor
                  ref={editorRef}
                  cotizacion={cotizacion}
                  onChange={(next) => void persistirCotizacion(next)}
                  hideSendActions
                  readonly={!cotizacionPermiteEdicionCompleta(cotizacion)}
                  compactHeader
                  onEnviarEstimacion={() => pedirVistaPrevia('estimacion')}
                />

                {shareUrl ? (
                  <View style={styles.shareBox}>
                    <View style={styles.shareHeader}>
                      <Link2 size={18} color={I.ink} strokeWidth={ICON_STROKE_WIDTH} />
                      <InstitutionalText role="h5">Link para el cliente</InstitutionalText>
                    </View>
                    <InstitutionalText role="caption" color="muted">
                      {cotizacion?.conversation
                        ? 'También puedes copiar el enlace si el cliente no lo vio en el chat.'
                        : 'No se envió por un canal. Copia el link o ábrelo en WhatsApp.'}
                    </InstitutionalText>
                    <InstitutionalText role="caption" color="muted" selectable style={styles.shareUrl}>
                      {shareUrl}
                    </InstitutionalText>
                    <TallerPildora
                      label="Copiar link"
                      tono="coral"
                      forma="hoja"
                      onPress={() => void avisarCopiaLink(shareUrl)}
                    />
                    {cotizacion?.cliente_telefono?.trim() ? (
                      <TallerPildora
                        label="Abrir WhatsApp"
                        tono="suave"
                        forma="hoja"
                        onPress={() => void compartirLink(shareUrl, cotizacion)}
                      />
                    ) : null}
                  </View>
                ) : null}

                {errorIa ? <Text style={styles.errorBanner}>{errorIa}</Text> : null}
              </>
            )}
          </ScrollView>

          <View
            onLayout={(event) => {
              const next = Math.ceil(event.nativeEvent.layout.height);
              setFooterHeight((prev) => (prev === next ? prev : next));
            }}
            style={[
              styles.footer,
              footerApilado && styles.footerStack,
              { paddingBottom: footerBottom },
            ]}
          >
            {!cotizacion ? (
              <>
                {generandoIa ? null : (
                  <TallerPildora
                    label={creandoManual ? 'Creando…' : 'Crear en blanco'}
                    tono="suave"
                    forma="hoja"
                    onPress={() => void handleCrearBorrador()}
                    disabled={ocupado}
                    loading={creandoManual}
                    style={[styles.footerBtnPair, footerApilado && styles.footerBtnFull]}
                  />
                )}
                <TallerPildora
                  label={
                    faseIa === 'precios'
                      ? 'Buscando precios…'
                      : generandoIa
                        ? 'Generando…'
                        : 'Generar con IA'
                  }
                  tono="coral"
                  forma="hoja"
                  onPress={() => void handleGenerarIa()}
                  disabled={ocupado}
                  loading={generandoIa}
                  leading={generandoIa || footerApilado ? undefined : (
                    <Sparkles size={16} color={I.onPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                  )}
                  style={[styles.footerBtnPair, footerApilado && styles.footerBtnFull]}
                />
              </>
            ) : puedeEnviar ? (
              <View style={[styles.footerCol, footerApilado && styles.footerBtnFull]}>
                {cotizacion?.estado === 'borrador' ? (
                  <TouchableOpacity
                    onPress={handleDescartarBorrador}
                    disabled={ocupado}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Descartar borrador"
                  >
                    <InstitutionalText role="caption" color="muted">
                      Descartar borrador
                    </InstitutionalText>
                  </TouchableOpacity>
                ) : null}
                <CotizacionBorradorAcciones
                  pendientesPrecio={pendientesPrecio}
                  puedeEnviarFirme={puedeEnviarFirme}
                  enviarFirmeLabel={
                    cotizacionEsActualizacion(cotizacion) ? 'Enviar cotización' : enviarLabel
                  }
                  confirmDisabled={ocupado}
                  sendDisabled={ocupado}
                  loading={enviando}
                  onConfirmarPrecios={() => editorRef.current?.abrirConfirmarPrecios()}
                  onEnviarFirme={() => pedirVistaPrevia('cotizacion')}
                />
              </View>
            ) : (
              <TallerPildora
                label="Listo"
                tono="suave"
                forma="hoja"
                onPress={handleClose}
                disabled={ocupado}
                style={styles.footerBtnGrow}
              />
            )}
          </View>
        </KeyboardAvoidingView>
        </View>
      </View>
      )}
      <VistaPreviaCotizacionClienteModal
        oscuro={pasoPatenteMinimal}
        visible={previewVisible}
        cotizacionId={cotizacion?.id}
        esActualizacion={cotizacionEsActualizacion(cotizacion)}
        tipoDocumento={tipoPreview}
        puedeEnviar={puedeEnviar}
        enviando={enviando}
        onClose={() => {
          envioRetenido.cancelar();
          setPreviewVisible(false);
        }}
        onEnviar={() => envioRetenido.pedirEnvio()}
      />
      <UpsellCuotaModal
        visible={upsellCuota.visible}
        mensaje={upsellCuota.mensaje}
        onClose={() => setUpsellCuota({ visible: false, mensaje: '' })}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  scrimHit: {
    zIndex: 0,
  },
  scrim: {
    backgroundColor: withOpacity(I.ink, 0.18),
    ...(Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' } as object)
      : null),
  },
  panel: {
    flex: 1,
    zIndex: 2,
    alignSelf: 'stretch',
    maxWidth: 560,
    marginHorizontal: SPACING.fixed.md,
    borderRadius: BORDERS.radius.xl,
    overflow: 'hidden',
    backgroundColor: I.paper,
    borderWidth: 1,
    borderColor: I.hairline,
    ...SHADOWS.editorial,
  },
  flex: { flex: 1, minHeight: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.fixed.md,
    paddingTop: SPACING.fixed.md,
    paddingBottom: SPACING.fixed.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: I.hairline,
    backgroundColor: I.paper,
    gap: SPACING.fixed.sm,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 2,
  },
  title: {
    ...SHEET_TITLE,
    color: I.ink,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitle: {
    ...SHEET_SUBTITLE,
    color: I.muted,
    textAlign: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  closeSpacer: {
    width: 36,
    height: 36,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.fixed.xs,
  },
  chip: {
    borderWidth: 1,
    borderColor: I.hairline,
    borderRadius: BORDERS.radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: I.paper,
  },
  chipOn: {
    backgroundColor: I.ink,
    borderColor: I.ink,
  },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: {
    paddingHorizontal: SPACING.container.horizontal,
    paddingTop: SPACING.fixed.sm,
    paddingBottom: SPACING.fixed.md,
    gap: SPACING.fixed.xs,
    flexGrow: 1,
  },
  sectionTitle: {
    marginBottom: SPACING.fixed.xxs,
  },
  section: {
    gap: SPACING.fixed.sm,
    marginBottom: SPACING.fixed.sm,
  },
  choiceBlock: {
    gap: SPACING.sm,
  },
  choiceBlockSeparated: {
    gap: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: I.hairline,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
  },
  fieldHalf: { flex: 1, minWidth: 0 },
  patenteLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  patenteHint: {
    ...SHEET_SUBTITLE,
    color: I.muted,
    marginTop: SPACING.xs,
  },
  vehiculoResumen: {
    gap: SPACING.xs,
    padding: SPACING.md,
    borderRadius: BORDERS.radius.md,
    backgroundColor: I.surfaceSoft,
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
  },
  underlineTabs: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: I.hairline,
  },
  underlineTab: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.sm,
    paddingTop: SPACING.xs,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -StyleSheet.hairlineWidth,
  },
  underlineTabActive: {
    borderBottomColor: I.ink,
  },
  errorBanner: {
    ...TYPOGRAPHY.styles.caption,
    color: I.semanticDown,
    backgroundColor: I.surfaceSoft,
    padding: SPACING.md,
    borderRadius: BORDERS.radius.md,
    marginTop: SPACING.sm,
  },
  shareBox: {
    marginTop: SPACING.sm,
    padding: SPACING.md,
    backgroundColor: COLORS.background.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: I.hairline,
    gap: SPACING.sm,
  },
  shareHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  shareUrl: {
    flexShrink: 1,
  },
  footer: {
    flexShrink: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACING.fixed.sm,
    paddingHorizontal: SPACING.container.horizontal,
    paddingTop: SPACING.fixed.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: I.hairline,
    backgroundColor: I.paper,
    zIndex: 5,
  },
  footerBtnPair: {
    flex: 1,
    minWidth: 0,
  },
  footerBtnFull: {
    flexGrow: 0,
    flexBasis: 'auto',
    width: '100%',
  },
  footerStack: {
    flexDirection: 'column',
  },
  footerCol: {
    flex: 1,
    minWidth: 0,
    gap: SPACING.fixed.xs,
  },
  footerBtnGrow: {
    flex: 1.15,
    minWidth: 0,
  },
});

export default CotizacionLibreModal;
