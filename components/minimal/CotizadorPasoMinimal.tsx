import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Ellipsis,
  Mic,
  Plus,
  Search,
  Square,
  Trash2,
  UserRound,
  X,
} from 'lucide-react-native';
import {
  BotonIconoMinimal,
  EstadoPildora,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL, type TonoEstadoMinimal } from '@/components/minimal/tokens';
import type { VehiculoPatenteState } from '@/components/chats/VehiculoPatenteSection';
import {
  contactosDesdeInbox,
  type ClienteModo,
  type ContactoCanal,
} from '@/components/chats/ClienteCanalPickerSection';
import ChileAddressField from '@/components/forms/ChileAddressField';
import type { ChileFormattedAddress } from '@/utils/chileAddressSearch';
import { pendientesPrecioCotizacion } from '@/components/cotizacion/repuestoCerteza';
import { useChatInboxQuery } from '@/hooks/useChatInboxQuery';
import cotizacionCanalService, {
  cotizacionPermiteEdicionCompleta,
  patchPrecioEscritoPorTaller,
  resolverManoObraLineas,
  type CotizacionCanal,
  type ProgresoBusquedaWeb,
  type RepuestoCotizacion,
} from '@/services/cotizacionCanalService';
import {
  dividirPedidoCotizador,
  dudasPendientesCotizacion,
  especificacionesPendientesCotizacion,
  lineasManoObraEditables,
  resumenPildoraDesdeCotizacion,
  subtotalRepuestoLinea,
  sugerenciasPendientesCotizacion,
  textoEtapaGeneracion,
  textoRespaldoPrecios,
  type FaseGeneracionMinimal,
} from '@/utils/cotizadorMinimal';
import {
  cobraAlCliente,
  dudaTexto,
} from '@/utils/decisionCotizador';
import {
  estadoCotizacionVista,
  etiquetaEstadoCotizacion,
} from '@/utils/cotizacionPresentacion';
import {
  busquedaWebPendiente,
  resumenPreciosRepuestos,
} from '@/utils/cotizacionPreciosWeb';
import { formatearMontoCLP, redondearCLP } from '@/utils/formatearMontoCLP';
import {
  resumenMargenRepuestos,
  TEXTO_SIN_COSTO,
  textoCobradoClp,
  textoMargenClp,
  textoMargenPct,
} from '@/utils/margenRepuestos';
import { totalesDesdeLineas } from '@/utils/totalesCotizacion';
import { DesgloseCotizacionMinimal, SeccionDesplegableMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import { desglosePrecioCotizacion } from '@/utils/desgloseCotizacionMinimal';
import { alertasValidacionVisibles } from '@/utils/validacionCotizacion';
import { haptics } from '@/utils/haptics';
import { showAlert } from '@/utils/platformAlert';

type SpeechChunk = { isFinal?: boolean; 0?: { transcript?: string } };
type SpeechResult = { results: ArrayLike<SpeechChunk> };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function crearReconocimientoVoz(): SpeechRecognitionLike | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = 'es-CL';
  rec.interimResults = true;
  rec.continuous = false;
  return rec;
}

function soportaDictadoWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const w = window as Window & {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

function tonoDesdeEstadoVista(cot: CotizacionCanal): TonoEstadoMinimal {
  const vista = estadoCotizacionVista(cot);
  if (vista === 'borrador') return 'borrador';
  if (vista === 'aceptada' || vista === 'entregada') return 'ok';
  if (vista === 'agendada') return 'agendada';
  if (vista === 'rechazada') return 'rechazada';
  return cot.visto_en ? 'vista' : 'enviada';
}

/** Transición suave en la misma pantalla: fade + desplazamiento corto + expansión. */
function AparicionMinimal({
  children,
  reducir,
}: {
  children: React.ReactNode;
  reducir: boolean;
}) {
  const progreso = useSharedValue(reducir ? 1 : 0);
  const altura = useSharedValue(0);
  const [altoMedido, setAltoMedido] = useState(0);
  const [terminado, setTerminado] = useState(reducir);
  const medido = altoMedido > 0;

  useEffect(() => {
    altura.set(altoMedido);
  }, [altoMedido, altura]);

  useEffect(() => {
    if (!medido || reducir) return;
    progreso.set(withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(() => setTerminado(true), 340);
    return () => clearTimeout(t);
  }, [medido, progreso, reducir]);

  const animando = medido && !terminado && !reducir;
  const contenedor = useAnimatedStyle(() => ({
    height: animando ? altura.value * progreso.value : ('auto' as const),
    opacity: progreso.value,
    overflow: 'hidden',
  }));
  const contenido = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progreso.value) * 10 }],
  }));

  return (
    <Animated.View style={contenedor}>
      <Animated.View
        style={[styles.medida, animando ? styles.medidaAbsoluta : null, contenido]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0) setAltoMedido(h);
        }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

export type CotizadorPasoMinimalProps = {
  visible: boolean;
  vehiculo: VehiculoPatenteState;
  clienteModo: ClienteModo;
  onClienteModoChange: (modo: ClienteModo) => void;
  contactoSeleccionado: ContactoCanal | null;
  onSeleccionarContacto: (c: ContactoCanal) => void;
  onLimpiarContacto: () => void;
  clienteNombre: string;
  onClienteNombreChange: (v: string) => void;
  clienteTelefono: string;
  onClienteTelefonoChange: (v: string) => void;
  modalidad: 'taller' | 'domicilio';
  onModalidadChange: (m: 'taller' | 'domicilio') => void;
  direccion: string;
  direccionValidada: ChileFormattedAddress | null;
  onDireccionChange: (v: string) => void;
  onDireccionValidadaChange: (addr: ChileFormattedAddress | null) => void;
  servicioNombre: string;
  descripcion: string;
  onPedidoChange: (servicioNombre: string, descripcion: string) => void;
  faseIa: FaseGeneracionMinimal;
  progresoIa: ProgresoBusquedaWeb | null;
  cancelandoBusqueda: boolean;
  creandoManual: boolean;
  enviando: boolean;
  ocupado: boolean;
  errorIa: string | null;
  cotizacion: CotizacionCanal | null;
  shareUrl: string | null;
  puedeEnviar: boolean;
  puedeEnviarFirme: boolean;
  pendientesPrecio: number;
  enviarLabel: string;
  onVolverPatente: () => void;
  onCerrar: () => void;
  onGenerarIa: () => void;
  onCrearEnBlanco: () => void;
  onCancelarBusqueda: () => void;
  onCotizacionChange: (next: CotizacionCanal) => void;
  onPedirEnviar: (tipo?: 'estimacion' | 'cotizacion') => void;
  onCompartirLink: (url: string, cot?: CotizacionCanal | null) => void;
  onDescartarBorrador: () => void;
  onAbrirEditorCompleto: () => void;
  onAbrirVistaPrevia: () => void;
  /** Servicios reales del taller para este vehículo (plantillas). */
  sugerenciasServicio?: string[];
  /** Título opcional en barra superior (cuando se reutiliza desde el detalle). */
  tituloBarra?: string;
};

type EdicionItem =
  | { tipo: 'mo'; id: string; nombre: string; monto: string }
  | { tipo: 'rep'; id: string; nombre: string; cantidad: string; precio: string }
  | null;

function subtotalGrupoCotizador(
  cotizacion: CotizacionCanal | null | undefined,
  grupo: 'mano_obra' | 'repuestos',

): string | null {
  if (!cotizacion) return null;
  const g = desglosePrecioCotizacion(cotizacion).grupos.find((x) => x.id === grupo);
  if (!g) return null;
  return g.subtotal == null ? 'Sin precio' : formatearMontoCLP(g.subtotal);
}

export function CotizadorPasoMinimal(props: CotizadorPasoMinimalProps) {
  const {
    visible,
    vehiculo,
    clienteModo,
    onClienteModoChange,
    contactoSeleccionado,
    onSeleccionarContacto,
    onLimpiarContacto,
    clienteNombre,
    onClienteNombreChange,
    clienteTelefono,
    onClienteTelefonoChange,
    modalidad,
    onModalidadChange,
    direccion,
    direccionValidada,
    onDireccionChange,
    onDireccionValidadaChange,
    servicioNombre,
    descripcion,
    onPedidoChange,
    faseIa,
    progresoIa,
    cancelandoBusqueda,
    creandoManual,
    enviando,
    ocupado,
    errorIa,
    cotizacion,
    shareUrl,
    puedeEnviar,
    puedeEnviarFirme,
    pendientesPrecio,
    enviarLabel,
    onVolverPatente,
    onCerrar,
    onGenerarIa,
    onCrearEnBlanco,
    onCancelarBusqueda,
    onCotizacionChange,
    onPedirEnviar,
    onCompartirLink,
    onDescartarBorrador,
    onAbrirEditorCompleto,
    onAbrirVistaPrevia,
  sugerenciasServicio = [],
    tituloBarra,
  } = props;

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const interCargada = useFuenteMinimal();
  const reducir = useReducedMotion();
  const estrecha = width < 360;
  const ancha = width >= 768;

  const [pedidoTexto, setPedidoTexto] = useState(() => descripcion || servicioNombre);
  const [escuchando, setEscuchando] = useState(false);
  const reconocimientoRef = useRef<SpeechRecognitionLike | null>(null);
  const dictadoDisponible = useMemo(() => soportaDictadoWeb(), []);

  const [contactosSheet, setContactosSheet] = useState(false);
  const [accionesSheet, setAccionesSheet] = useState(false);
  const [confirmarPreciosSheet, setConfirmarPreciosSheet] = useState(false);
  const [preciosManual, setPreciosManual] = useState<Record<string, string>>({});
  const [margenAbierto, setMargenAbierto] = useState(false);
  const [omitirAclaracion, setOmitirAclaracion] = useState(false);
  const [especificacionTexto, setEspecificacionTexto] = useState('');
  const [accionBusy, setAccionBusy] = useState(false);
  const [edicion, setEdicion] = useState<EdicionItem>(null);
  const [datosSheet, setDatosSheet] = useState(false);
  const [accionDatos, setAccionDatos] = useState<'generar' | 'blanco'>('generar');
  const [menuPedido, setMenuPedido] = useState(false);

  const { data: inbox = [] } = useChatInboxQuery(visible && !cotizacion);
  const contactos = useMemo(() => contactosDesdeInbox(inbox), [inbox]);

  useEffect(() => {
    return () => {
      try {
        reconocimientoRef.current?.stop();
      } catch {
        // noop
      }
      reconocimientoRef.current = null;
    };
  }, []);

  const actualizarPedido = useCallback(
    (texto: string) => {
      setPedidoTexto(texto);
      const { servicioNombre: serv, descripcion: desc } = dividirPedidoCotizador(texto);
      onPedidoChange(serv, desc);
    },
    [onPedidoChange],
  );

  const toggleDictado = useCallback(() => {
    if (reconocimientoRef.current) {
      reconocimientoRef.current.stop();
      return;
    }
    const rec = crearReconocimientoVoz();
    if (!rec) return;
    const base = pedidoTexto.trim();
    reconocimientoRef.current = rec;
    setEscuchando(true);
    haptics.ligero();

    rec.onresult = (event) => {
      let final = '';
      let parcial = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const pieza = event.results[i]?.[0]?.transcript ?? '';
        if (event.results[i]?.isFinal) final += pieza;
        else parcial += pieza;
      }
      const transcrito = (final || parcial).trim();
      if (!transcrito) return;
      const combinado = base ? `${base} ${transcrito}` : transcrito;
      actualizarPedido(combinado);
    };
    rec.onerror = () => {
      setEscuchando(false);
      reconocimientoRef.current = null;
    };
    rec.onend = () => {
      setEscuchando(false);
      reconocimientoRef.current = null;
    };
    try {
      rec.start();
    } catch {
      setEscuchando(false);
      reconocimientoRef.current = null;
    }
  }, [actualizarPedido, pedidoTexto]);

  const dudasPendientes = useMemo(() => dudasPendientesCotizacion(cotizacion), [cotizacion]);
  const specsPendientes = useMemo(
    () => especificacionesPendientesCotizacion(cotizacion),
    [cotizacion],
  );
  const sugerenciasPendientes = useMemo(
    () => sugerenciasPendientesCotizacion(cotizacion),
    [cotizacion],
  );

  const mostrarAclaracion = Boolean(
    cotizacion
      && !omitirAclaracion
      && (dudasPendientes.length > 0 || specsPendientes.length > 0),
  );
  const pasoNumero = cotizacion && !mostrarAclaracion ? 3 : 2;
  const pildoraVehiculo = useMemo(
    () => resumenPildoraDesdeCotizacion(cotizacion, vehiculo),
    [cotizacion, vehiculo],
  );

  const editable = Boolean(cotizacion && cotizacionPermiteEdicionCompleta(cotizacion));
  const lineasMo = useMemo(
    () => (cotizacion ? lineasManoObraEditables(cotizacion) : []),
    [cotizacion],
  );
  const repuestos = useMemo(() => cotizacion?.repuestos ?? [], [cotizacion]);
  const repuestosCobrados = useMemo(
    () => repuestos.filter(cobraAlCliente),
    [repuestos],
  );

  const canon = useMemo(() => {
    if (!cotizacion) return null;
    return totalesDesdeLineas({
      repuestos,
      manoObraLineas: resolverManoObraLineas(cotizacion),
      descuentoTipo: cotizacion.descuento_tipo,
      descuentoAlcance: cotizacion.descuento_alcance,
      descuentoValor: cotizacion.descuento_valor,
      totalPersistido: cotizacion.total_persistido_clp ?? cotizacion.total_clp,
    });
  }, [cotizacion, repuestos]);

  const margenResumen = useMemo(
    () => resumenMargenRepuestos(repuestosCobrados),
    [repuestosCobrados],
  );

  const alertasValidacion = useMemo(
    () => (cotizacion ? alertasValidacionVisibles((cotizacion.metadata as Record<string, unknown> | undefined)?.alertas_validacion) : []),
    [cotizacion],
  );

  const resumenPrecios = useMemo(
    () => resumenPreciosRepuestos(cotizacion),
    [cotizacion],
  );

  const pendientesLista = useMemo(
    () => (cotizacion ? pendientesPrecioCotizacion(cotizacion) : []),
    [cotizacion],
  );

  const cotizacionId = cotizacion?.id;

  // --- Acciones contra backend existente ---
  const handleConfirmarDuda = useCallback(
    async (dudaId: string) => {
      if (!cotizacionId || accionBusy) return;
      setAccionBusy(true);
      try {
        const actualizada = await cotizacionCanalService.confirmarDuda(cotizacionId, dudaId);
        onCotizacionChange(actualizada);
        haptics.exito();
      } catch {
        showAlert('No se pudo confirmar', 'Intenta de nuevo.');
      } finally {
        setAccionBusy(false);
      }
    },
    [accionBusy, cotizacionId, onCotizacionChange],
  );

  const handleDefinirEspecificacion = useCallback(
    async (rep: RepuestoCotizacion, spec: string) => {
      const limpio = spec.trim();
      if (!cotizacionId || !rep.id || !limpio || accionBusy) return;
      setAccionBusy(true);
      try {
        const res = await cotizacionCanalService.definirEspecificacion(cotizacionId, {
          repuesto_id: String(rep.id),
          especificacion: limpio,
        });
        onCotizacionChange(res.cotizacion);
        setEspecificacionTexto('');
        haptics.exito();
      } catch {
        showAlert('No se pudo guardar', 'Intenta de nuevo con la especificación.');
      } finally {
        setAccionBusy(false);
      }
    },
    [accionBusy, cotizacionId, onCotizacionChange],
  );

  const handleDecidirSugerencia = useCallback(
    async (rep: RepuestoCotizacion, accion: 'aceptar' | 'descartar') => {
      if (!cotizacionId || !rep.id || accionBusy) return;
      setAccionBusy(true);
      try {
        const actualizada = await cotizacionCanalService.decidirSugerencia(
          cotizacionId,
          String(rep.id),
          accion,
        );
        onCotizacionChange(actualizada);
        haptics.seleccion();
      } catch {
        showAlert('No se pudo actualizar', 'Intenta de nuevo.');
      } finally {
        setAccionBusy(false);
      }
    },
    [accionBusy, cotizacionId, onCotizacionChange],
  );

  const handleBuscarPrecios = useCallback(
    async (rep?: RepuestoCotizacion) => {
      if (!cotizacionId || accionBusy) return;
      const objetivos = rep ? [rep] : resumenPrecios.lineasSinTienda;
      const ids = objetivos.map((r) => String(r.id || '')).filter(Boolean);
      if (!ids.length) return;
      setAccionBusy(true);
      try {
        const res = await cotizacionCanalService.cotizarItems(cotizacionId, {
          nombres: [],
          repuestos,
          repuesto_ids: ids,
        });
        onCotizacionChange(res.cotizacion);
        haptics.exito();
      } catch {
        showAlert('No se pudo buscar precio', 'Puedes escribir el monto a mano en la línea.');
      } finally {
        setAccionBusy(false);
      }
    },
    [accionBusy, cotizacionId, onCotizacionChange, repuestos, resumenPrecios.lineasSinTienda],
  );

  const handleConfirmarPrecio = useCallback(
    async (rep: RepuestoCotizacion, montoRaw?: string) => {
      if (!cotizacionId || !rep.id || accionBusy) return;
      const parsed = redondearCLP(montoRaw ?? rep.precio_unitario_clp);
      if (parsed <= 0) {
        showAlert('Ingresa un monto', 'El precio debe ser mayor a $0.');
        return;
      }
      setAccionBusy(true);
      try {
        const res = await cotizacionCanalService.confirmarPrecioRepuesto(cotizacionId, {
          repuesto_id: String(rep.id),
          precio_clp: parsed,
        });
        onCotizacionChange(res.cotizacion);
        setEdicion(null);
        haptics.exito();
      } catch {
        try {
          const res = await cotizacionCanalService.asumirPrecioRepuesto(cotizacionId, [
            String(rep.id),
          ]);
          onCotizacionChange(res.cotizacion);
          setEdicion(null);
          haptics.exito();
        } catch {
          showAlert('No se pudo fijar el precio', 'Intenta de nuevo.');
        }
      } finally {
        setAccionBusy(false);
      }
    },
    [accionBusy, cotizacionId, onCotizacionChange],
  );

  // --- Edición en línea de ítems ---
  const guardarEdicionMo = useCallback(() => {
    if (!cotizacion || edicion?.tipo !== 'mo') return;
    const nombreLimpio = edicion.nombre.trim() || 'Mano de obra';
    const monto = Math.max(0, redondearCLP(edicion.monto.replace(/\D/g, '')));
    const nextLineas = lineasMo.map((l) =>
      l.id === edicion.id ? { ...l, nombre: nombreLimpio, monto_clp: monto } : l,
    );
    const totalMo = nextLineas.reduce((acc, l) => acc + redondearCLP(l.monto_clp), 0);
    onCotizacionChange({
      ...cotizacion,
      mano_obra_lineas: nextLineas,
      mano_obra_clp: totalMo,
    });
    setEdicion(null);
    haptics.ligero();
  }, [cotizacion, edicion, lineasMo, onCotizacionChange]);

  const eliminarMo = useCallback(
    (id: string) => {
      if (!cotizacion) return;
      const nextLineas = lineasMo.filter((l) => l.id !== id);
      const totalMo = nextLineas.reduce((acc, l) => acc + redondearCLP(l.monto_clp), 0);
      onCotizacionChange({
        ...cotizacion,
        mano_obra_lineas: nextLineas,
        mano_obra_clp: totalMo,
      });
      setEdicion(null);
    },
    [cotizacion, lineasMo, onCotizacionChange],
  );

  const agregarMo = useCallback(() => {
    if (!cotizacion) return;
    const id = `mo-${Date.now()}`;
    const nueva = { id, nombre: 'Mano de obra', monto_clp: 0 };
    const nextLineas = [...lineasMo, nueva];
    onCotizacionChange({
      ...cotizacion,
      mano_obra_lineas: nextLineas,
    });
    setEdicion({ tipo: 'mo', id, nombre: nueva.nombre, monto: '' });
  }, [cotizacion, lineasMo, onCotizacionChange]);

  const guardarEdicionRep = useCallback(() => {
    if (!cotizacion || edicion?.tipo !== 'rep') return;
    const nombreLimpio = edicion.nombre.trim() || 'Repuesto';
    const qty = Math.max(1, parseInt(edicion.cantidad.replace(/\D/g, ''), 10) || 1);
    const precio = Math.max(0, redondearCLP(edicion.precio.replace(/\D/g, '')));
    const nextReps = repuestos.map((r, i) => {
      const key = String(r.id || `rep-${i}`);
      if (key !== edicion.id) return r;
      return {
        ...r,
        nombre: nombreLimpio,
        cantidad: qty,
        ...patchPrecioEscritoPorTaller(precio),
      };
    });
    onCotizacionChange({ ...cotizacion, repuestos: nextReps });
    setEdicion(null);
    haptics.ligero();
  }, [cotizacion, edicion, onCotizacionChange, repuestos]);

  const eliminarRep = useCallback(
    (id: string) => {
      if (!cotizacion) return;
      const nextReps = repuestos.filter((r, i) => String(r.id || `rep-${i}`) !== id);
      onCotizacionChange({ ...cotizacion, repuestos: nextReps });
      setEdicion(null);
    },
    [cotizacion, onCotizacionChange, repuestos],
  );

  const agregarRep = useCallback(() => {
    if (!cotizacion) return;
    const id = `rep-${Date.now()}`;
    const nuevo: RepuestoCotizacion = {
      id,
      nombre: '',
      cantidad: 1,
      precio_unitario_clp: 0,
      origen: 'pedido',
      estado_sugerencia: 'aceptada',
    };
    onCotizacionChange({ ...cotizacion, repuestos: [...repuestos, nuevo] });
    setEdicion({ tipo: 'rep', id, nombre: '', cantidad: '1', precio: '' });
  }, [cotizacion, onCotizacionChange, repuestos]);

  const abrirSheetConfirmarPrecios = useCallback(() => {
    const mapa: Record<string, string> = {};
    for (const p of pendientesLista) {
      const rep = repuestos.find((r) => String(r.id) === String(p.id));
      const actual = redondearCLP(rep?.precio_unitario_clp);
      mapa[String(p.id)] = actual > 0 ? String(actual) : '';
    }
    setPreciosManual(mapa);
    setConfirmarPreciosSheet(true);
  }, [pendientesLista, repuestos]);

  const totalTexto = canon?.totales_completos && canon.total_clp != null
    ? formatearMontoCLP(canon.total_clp)
    : 'Incompleto';

  const sugerencias = useMemo(() => {
    const reales = sugerenciasServicio.map((t) => t.trim()).filter(Boolean);
    const base = reales.length ? reales : ['Cambio de aceite', 'Pastillas de freno'];
    return Array.from(new Set(base)).slice(0, 4);
  }, [sugerenciasServicio]);

  const faltanDatosCliente = useCallback((): string | null => {
    if (clienteModo === 'mensajes' && !contactoSeleccionado) {
      return 'Elige un cliente de tus mensajes o cambia a “Nuevo”.';
    }
    if (clienteModo === 'mensajes' && contactoSeleccionado) {
      if (!(contactoSeleccionado.nombre || clienteNombre).trim()) return 'Ingresa el nombre del cliente.';
    } else if (!clienteNombre.trim()) {
      return 'Ingresa el nombre del cliente.';
    }
    if (modalidad === 'domicilio') {
      if (!direccion.trim()) return 'Ingresa la dirección para servicio a domicilio.';
      if (!direccionValidada) return 'Selecciona una dirección válida de la lista de sugerencias.';
    }
    return null;
  }, [
    clienteModo,
    contactoSeleccionado,
    clienteNombre,
    modalidad,
    direccion,
    direccionValidada,
  ]);

  const pedirDatosOEjecutar = useCallback(
    (accion: 'generar' | 'blanco') => {
      Keyboard.dismiss();
      if (accion === 'generar' && !pedidoTexto.trim()) return;
      if (faltanDatosCliente()) {
        setAccionDatos(accion);
        setDatosSheet(true);
        return;
      }
      if (accion === 'generar') onGenerarIa();
      else onCrearEnBlanco();
    },
    [faltanDatosCliente, onCrearEnBlanco, onGenerarIa, pedidoTexto],
  );

  const confirmarDatos = useCallback(() => {
    if (faltanDatosCliente()) return;
    setDatosSheet(false);
    if (accionDatos === 'generar') onGenerarIa();
    else onCrearEnBlanco();
  }, [accionDatos, faltanDatosCliente, onCrearEnBlanco, onGenerarIa]);

  const vistaActual = !cotizacion
    ? (faseIa !== 'idle' ? 'generando' : 'pedido')
    : (mostrarAclaracion ? 'aclaracion' : 'resultado');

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
        testID="cotizador-paso-minimal"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View style={[styles.columna, ancha && styles.columnaAncha]}>
            {/* Barra superior fija */}
            <View style={styles.topBar}>
              <BotonIconoMinimal
                onPress={vistaActual === 'pedido' ? onVolverPatente : onCerrar}
                label={vistaActual === 'pedido' ? 'Volver a patente' : 'Cerrar'}
                testID="cotizador-minimal-volver"
              >
                <ChevronLeft size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
              </BotonIconoMinimal>

              {tituloBarra ? (
                <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue} numberOfLines={1}>
                  {tituloBarra}
                </TextoMinimal>
              ) : (
                <View style={styles.steps} accessibilityLabel={`Paso ${pasoNumero} de 3`}>
                  <View style={[styles.stepBar, styles.stepBarOn]} />
                  <View style={[styles.stepBar, styles.stepBarOn]} />
                  <View style={[styles.stepBar, pasoNumero === 3 && styles.stepBarOn]} />
                  <TextoMinimal size={13} color={MINIMAL.apagado} style={styles.stepTexto}>
                    Paso {pasoNumero} de 3
                  </TextoMinimal>
                </View>
              )}

              {cotizacion || vistaActual === 'pedido' ? (
                <BotonIconoMinimal
                  onPress={() => (cotizacion ? setAccionesSheet(true) : setMenuPedido(true))}
                  label="Más opciones"
                  testID="cotizador-minimal-opciones"
                >
                  <Ellipsis size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                </BotonIconoMinimal>
              ) : (
                <View style={styles.topSpacer} />
              )}
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Píldora del vehículo siempre visible */}
              <Pressable
                onPress={vistaActual === 'pedido' ? onVolverPatente : undefined}
                disabled={vistaActual !== 'pedido'}
                style={styles.vehiculoPill}
                accessibilityRole={vistaActual === 'pedido' ? 'button' : 'text'}
                accessibilityLabel={`Vehículo ${pildoraVehiculo.placa} ${pildoraVehiculo.detalle}`}
                testID="cotizador-minimal-vehiculo-pill"
              >
                {pildoraVehiculo.placa ? (
                  <PlacaPatente texto={pildoraVehiculo.placa} />
                ) : null}
                <TextoMinimal
                  size={14}
                  color={MINIMAL.secundario}
                  style={styles.flex}
                  numberOfLines={1}
                >
                  {pildoraVehiculo.detalle}
                </TextoMinimal>
              </Pressable>

              {/* ================= VISTA 1: PEDIDO ================= */}
              {vistaActual === 'pedido' ? (
                <AparicionMinimal key="vista-pedido" reducir={reducir}>
                  <View>
                    <TextoMinimal
                      peso="semi"
                      size={estrecha ? 30 : 36}
                      style={styles.h1Pedido}
                      accessibilityRole="header"
                    >
                      {'¿Qué servicio\nnecesita?'}
                    </TextoMinimal>
                    <View style={styles.sugs}>
                      {sugerencias.map((sug) => (
                        <Pressable
                          key={sug}
                          onPress={() => {
                            haptics.seleccion();
                            actualizarPedido(sug);
                          }}
                          style={styles.sugChip}
                          accessibilityRole="button"
                          accessibilityLabel={sug}
                          testID="cotizador-minimal-sugerencia"
                        >
                          <TextoMinimal size={15} color="#C7C7CC">{sug}</TextoMinimal>
                        </Pressable>
                      ))}
                    </View>
                    {errorIa && !datosSheet ? (
                      <View style={styles.errorCard} testID="cotizador-minimal-error">
                        <TextoMinimal size={14} color="#E58A8A">{errorIa}</TextoMinimal>
                      </View>
                    ) : null}
                  </View>
                </AparicionMinimal>
              ) : null}

              {/* ================= VISTA 2: GENERANDO ================= */}
              {vistaActual === 'generando' ? (
                <AparicionMinimal key="vista-generando" reducir={reducir}>
                  <View>
                    {pedidoTexto.trim() ? (
                      <View style={styles.burbujaPedido}>
                        <TextoMinimal size={16} color={MINIMAL.tinta} style={styles.burbujaTexto}>
                          {pedidoTexto.trim()}
                        </TextoMinimal>
                      </View>
                    ) : null}
                    <View
                      style={styles.lineaGenerando}
                      testID="cotizador-minimal-generando"
                      accessibilityLiveRegion="polite"
                    >
                      <View style={styles.pulsoHalo}>
                        <View style={styles.pulsoPunto} />
                      </View>
                      <TextoMinimal size={16} color={MINIMAL.tenue}>
                        {textoEtapaGeneracion(faseIa, progresoIa)}
                      </TextoMinimal>
                    </View>
                  </View>
                </AparicionMinimal>
              ) : null}

              {/* ================= VISTA 3: ACLARACIÓN ================= */}
              {vistaActual === 'aclaracion' && cotizacion ? (
                <AparicionMinimal key="vista-aclaracion" reducir={reducir}>
                  <View style={styles.bloque} testID="cotizador-minimal-aclaracion">
                    {pedidoTexto.trim() || cotizacion.servicio_nombre ? (
                      <View style={styles.burbujaPedido}>
                        <TextoMinimal size={16} color={MINIMAL.tinta} style={styles.burbujaTexto}>
                          {pedidoTexto.trim() || cotizacion.servicio_nombre}
                        </TextoMinimal>
                      </View>
                    ) : null}

                    {dudasPendientes.length > 0 ? (
                      <>
                        <TextoMinimal peso="semi" size={24} style={styles.pregunta}>
                          {dudaTexto(dudasPendientes[0])}
                        </TextoMinimal>
                        <View style={styles.respuestas}>
                          <Pressable
                            onPress={() => void handleConfirmarDuda(String(dudasPendientes[0].id))}
                            disabled={accionBusy}
                            style={styles.respuestaBtn}
                            accessibilityRole="button"
                            accessibilityLabel="Confirmar y continuar"
                            testID="cotizador-minimal-confirmar-duda"
                          >
                            <TextoMinimal peso="medio" size={16}>
                              {accionBusy ? 'Confirmando…' : 'Confirmar y continuar'}
                            </TextoMinimal>
                            <ChevronRight size={18} color={MINIMAL.apagado} />
                          </Pressable>
                        </View>
                      </>
                    ) : specsPendientes.length > 0 ? (
                      <>
                        <TextoMinimal peso="semi" size={24} style={styles.pregunta}>
                          ¿Qué especificación usamos para {specsPendientes[0].nombre}?
                        </TextoMinimal>
                        {specsPendientes[0].opciones?.length ? (
                          <View style={styles.respuestas}>
                            {specsPendientes[0].opciones.slice(0, 3).map((op) => {
                              const label = op.especificacion || op.nombre;
                              return (
                                <Pressable
                                  key={op.id}
                                  onPress={() =>
                                    void handleDefinirEspecificacion(specsPendientes[0], label)
                                  }
                                  disabled={accionBusy}
                                  style={styles.respuestaBtn}
                                  accessibilityRole="button"
                                  accessibilityLabel={label}
                                >
                                  <TextoMinimal peso="medio" size={16} style={styles.flex} numberOfLines={1}>
                                    {label}
                                  </TextoMinimal>
                                  <ChevronRight size={18} color={MINIMAL.apagado} />
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}
                        <View style={styles.replyRow}>
                          <TextInput
                            value={especificacionTexto}
                            onChangeText={setEspecificacionTexto}
                            placeholder="Escribe la especificación…"
                            placeholderTextColor={MINIMAL.apagado}
                            style={[styles.replyInput, interCargada ? styles.inputInter : null]}
                            onSubmitEditing={() =>
                              void handleDefinirEspecificacion(
                                specsPendientes[0],
                                especificacionTexto,
                              )
                            }
                            accessibilityLabel="Especificación del repuesto"
                          />
                          <Pressable
                            onPress={() =>
                              void handleDefinirEspecificacion(
                                specsPendientes[0],
                                especificacionTexto,
                              )
                            }
                            disabled={accionBusy || !especificacionTexto.trim()}
                            style={[
                              styles.replySend,
                              (!especificacionTexto.trim() || accionBusy) && styles.btnDeshabilitado,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Enviar especificación"
                          >
                            <Check size={18} color={MINIMAL.sobreBlanco} strokeWidth={2.2} />
                          </Pressable>
                        </View>
                      </>
                    ) : null}

                    <Pressable
                      onPress={() => setOmitirAclaracion(true)}
                      style={styles.linkSecundario}
                      accessibilityRole="button"
                      accessibilityLabel="Ver borrador"
                      testID="cotizador-minimal-ver-borrador"
                    >
                      <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
                        Ver borrador
                      </TextoMinimal>
                    </Pressable>
                  </View>
                </AparicionMinimal>
              ) : null}

              {/* ================= VISTA 4: RESULTADO ================= */}
              {vistaActual === 'resultado' && cotizacion ? (
                <AparicionMinimal key="vista-resultado" reducir={reducir}>
                  <View style={styles.resultado} testID="cotizador-minimal-resultado">
                    <TextoMinimal
                      peso="semi"
                      size={estrecha ? 23 : 26}
                      style={styles.svcTitle}
                      accessibilityRole="header"
                    >
                      {cotizacion.servicio_nombre || 'Cotización'}
                    </TextoMinimal>

                    {dudasPendientes.length > 0 ? (
                      <Pressable
                        onPress={() => setOmitirAclaracion(false)}
                        style={styles.avisoCard}
                        accessibilityRole="button"
                        accessibilityLabel="Resolver aclaración pendiente"
                      >
                        <TextoMinimal size={14} color="#E2C27A" style={styles.flex}>
                          Falta confirmar {dudasPendientes.length} aviso(s) antes de enviar.
                        </TextoMinimal>
                        <TextoMinimal peso="semi" size={14} color={MINIMAL.tinta}>
                          Resolver
                        </TextoMinimal>
                      </Pressable>
                    ) : null}

                    {pendientesPrecio > 0 || busquedaWebPendiente(cotizacion) ? (
                      <View style={styles.avisoCard}>
                        <TextoMinimal size={14} color="#E2C27A">
                          {textoRespaldoPrecios(cotizacion, pendientesPrecio)}
                        </TextoMinimal>
                      </View>
                    ) : null}

                    {alertasValidacion.length > 0 ? (
                      <View style={styles.avisoCard}>
                        <TextoMinimal size={14} color="#E2C27A">
                          {alertasValidacion[0].etiqueta || alertasValidacion[0].repuesto}
                          {alertasValidacion[0].motivo ? `: ${alertasValidacion[0].motivo}` : ''}
                        </TextoMinimal>
                      </View>
                    ) : null}

                    {sugerenciasPendientes.length > 0 ? (
                      <View style={styles.sugerenciasCard} testID="cotizador-minimal-sugerencias">
                        <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado}>
                          Complementos sugeridos
                        </TextoMinimal>
                        {sugerenciasPendientes.map((sug, idx) => {
                          const sub = subtotalRepuestoLinea(sug);
                          return (
                            <View key={String(sug.id || idx)} style={styles.sugItem}>
                              <View style={styles.sugTop}>
                                <TextoMinimal peso="medio" size={15} style={styles.flex}>
                                  {sug.nombre}
                                </TextoMinimal>
                                {sub != null ? (
                                  <TextoMinimal peso="medio" size={15} style={styles.tabular}>
                                    {formatearMontoCLP(sub)}
                                  </TextoMinimal>
                                ) : null}
                              </View>
                              {sug.motivo_sugerencia ? (
                                <TextoMinimal size={13} color={MINIMAL.servicio}>
                                  {sug.motivo_sugerencia}
                                </TextoMinimal>
                              ) : null}
                              {editable ? (
                                <View style={styles.sugAcciones}>
                                  <Pressable
                                    onPress={() => void handleDecidirSugerencia(sug, 'aceptar')}
                                    disabled={accionBusy}
                                    style={styles.sugBtnPrim}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Incluir ${sug.nombre}`}
                                  >
                                    <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>
                                      Incluir
                                    </TextoMinimal>
                                  </Pressable>
                                  <Pressable
                                    onPress={() => void handleDecidirSugerencia(sug, 'descartar')}
                                    disabled={accionBusy}
                                    style={styles.sugBtnSec}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Descartar ${sug.nombre}`}
                                  >
                                    <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue}>
                                      Descartar
                                    </TextoMinimal>
                                  </Pressable>
                                </View>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    ) : null}

                    <View style={styles.brk}>

                      {/* Mano de obra */}
                      <SeccionDesplegableMinimal
                        titulo="Mano de obra"
                        cantidad={lineasMo.length}
                        desplegable={lineasMo.length + repuestosCobrados.length > 1 && lineasMo.length > 0}
                        inicialAbierta
                        testID="cotizador-minimal-mano-obra"
                        sinBorde
                        subtotalTexto={subtotalGrupoCotizador(cotizacion, 'mano_obra')}
                      >
                      {lineasMo.map((mo) => {
                        const editando = edicion?.tipo === 'mo' && edicion.id === mo.id;
                        if (editando) {
                          return (
                            <View key={mo.id} style={styles.inlineEditor} testID="cotizador-minimal-inline-editor">
                              <TextInput
                                value={edicion.nombre}
                                onChangeText={(nombre) => setEdicion({ ...edicion, nombre })}
                                placeholder="Nombre del trabajo"
                                placeholderTextColor={MINIMAL.apagado}
                                style={[styles.campoInput, interCargada ? styles.inputInter : null]}
                                accessibilityLabel="Nombre mano de obra"
                              />
                              <TextInput
                                value={edicion.monto}
                                onChangeText={(monto) =>
                                  setEdicion({ ...edicion, monto: monto.replace(/\D/g, '') })
                                }
                                placeholder="Monto CLP"
                                placeholderTextColor={MINIMAL.apagado}
                                keyboardType="number-pad"
                                style={[styles.campoInput, interCargada ? styles.inputInter : null]}
                                accessibilityLabel="Monto mano de obra"
                                testID="cotizador-minimal-edit-monto"
                              />
                              <View style={styles.inlineAcciones}>
                                <Pressable
                                  onPress={guardarEdicionMo}
                                  style={styles.inlineBtnGuardar}
                                  accessibilityRole="button"
                                  accessibilityLabel="Guardar mano de obra"
                                  testID="cotizador-minimal-edit-guardar"
                                >
                                  <TextoMinimal peso="semi" size={14} color={MINIMAL.sobreBlanco}>
                                    Guardar
                                  </TextoMinimal>
                                </Pressable>
                                <Pressable
                                  onPress={() => setEdicion(null)}
                                  style={styles.inlineBtnSec}
                                  accessibilityRole="button"
                                  accessibilityLabel="Cancelar edición"
                                >
                                  <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue}>
                                    Cancelar
                                  </TextoMinimal>
                                </Pressable>
                                {lineasMo.length > 1 ? (
                                  <Pressable
                                    onPress={() => eliminarMo(mo.id)}
                                    style={styles.inlineBtnIcon}
                                    accessibilityRole="button"
                                    accessibilityLabel="Eliminar mano de obra"
                                  >
                                    <Trash2 size={16} color="#E58A8A" />
                                  </Pressable>
                                ) : null}
                              </View>
                            </View>
                          );
                        }
                        return (
                          <Pressable
                            key={mo.id}
                            onPress={() => {
                              if (!editable) return;
                              setEdicion({
                                tipo: 'mo',
                                id: mo.id,
                                nombre: mo.nombre,
                                monto: mo.monto_clp > 0 ? String(mo.monto_clp) : '',
                              });
                            }}
                            disabled={!editable}
                            style={styles.itemRow}
                            accessibilityRole={editable ? 'button' : 'text'}
                            accessibilityLabel={`${mo.nombre}, ${formatearMontoCLP(mo.monto_clp)}`}
                            testID={`cotizador-minimal-mo-${mo.id}`}
                          >
                            <TextoMinimal size={16} color={MINIMAL.tintaSuave} style={styles.flex}>
                              {mo.nombre}
                            </TextoMinimal>
                            <TextoMinimal peso="medio" size={16} style={styles.tabular}>
                              {formatearMontoCLP(mo.monto_clp)}
                            </TextoMinimal>
                          </Pressable>
                        );
                      })}
                      </SeccionDesplegableMinimal>
                      {/* Repuestos */}
                      <SeccionDesplegableMinimal
                        titulo="Repuestos"
                        cantidad={repuestosCobrados.length}
                        desplegable={lineasMo.length + repuestosCobrados.length > 1 && repuestosCobrados.length > 0}
                        inicialAbierta
                        testID="cotizador-minimal-repuestos"
                        subtotalTexto={subtotalGrupoCotizador(cotizacion, 'repuestos')}
                      >
                      {repuestosCobrados.length === 0 ? (
                        <TextoMinimal size={14} color={MINIMAL.apagado} style={styles.vacioLinea}>
                          Sin repuestos agregados
                        </TextoMinimal>
                      ) : (
                        repuestosCobrados.map((rep, idx) => {
                          const key = String(rep.id || `rep-${idx}`);
                          const sub = subtotalRepuestoLinea(rep);
                          const editando = edicion?.tipo === 'rep' && edicion.id === key;
                          if (editando) {
                            return (
                              <View key={key} style={styles.inlineEditor} testID="cotizador-minimal-inline-editor">
                                <TextInput
                                  value={edicion.nombre}
                                  onChangeText={(nombre) => setEdicion({ ...edicion, nombre })}
                                  placeholder="Nombre del repuesto"
                                  placeholderTextColor={MINIMAL.apagado}
                                  style={[styles.campoInput, interCargada ? styles.inputInter : null]}
                                  accessibilityLabel="Nombre del repuesto"
                                />
                                <View style={styles.editDosCols}>
                                  <TextInput
                                    value={edicion.cantidad}
                                    onChangeText={(cantidad) =>
                                      setEdicion({
                                        ...edicion,
                                        cantidad: cantidad.replace(/\D/g, ''),
                                      })
                                    }
                                    placeholder="Cant."
                                    placeholderTextColor={MINIMAL.apagado}
                                    keyboardType="number-pad"
                                    style={[
                                      styles.campoInput,
                                      styles.colCant,
                                      interCargada ? styles.inputInter : null,
                                    ]}
                                    accessibilityLabel="Cantidad"
                                  />
                                  <TextInput
                                    value={edicion.precio}
                                    onChangeText={(precio) =>
                                      setEdicion({
                                        ...edicion,
                                        precio: precio.replace(/\D/g, ''),
                                      })
                                    }
                                    placeholder="Precio unitario CLP"
                                    placeholderTextColor={MINIMAL.apagado}
                                    keyboardType="number-pad"
                                    style={[
                                      styles.campoInput,
                                      styles.flex,
                                      interCargada ? styles.inputInter : null,
                                    ]}
                                    accessibilityLabel="Precio unitario CLP"
                                    testID="cotizador-minimal-edit-precio"
                                  />
                                </View>
                                <View style={styles.inlineAcciones}>
                                  <Pressable
                                    onPress={guardarEdicionRep}
                                    style={styles.inlineBtnGuardar}
                                    accessibilityRole="button"
                                    accessibilityLabel="Guardar repuesto"
                                    testID="cotizador-minimal-edit-guardar"
                                  >
                                    <TextoMinimal peso="semi" size={14} color={MINIMAL.sobreBlanco}>
                                      Guardar
                                    </TextoMinimal>
                                  </Pressable>
                                  {rep.id && (rep.nombre || '').trim() ? (
                                    <Pressable
                                      onPress={() => void handleBuscarPrecios(rep)}
                                      disabled={accionBusy}
                                      style={styles.inlineBtnSec}
                                      accessibilityRole="button"
                                      accessibilityLabel="Buscar precio"
                                    >
                                      <Search size={14} color={MINIMAL.tinta} />
                                      <TextoMinimal peso="medio" size={13} color={MINIMAL.tinta}>
                                        Buscar
                                      </TextoMinimal>
                                    </Pressable>
                                  ) : null}
                                  <Pressable
                                    onPress={() => setEdicion(null)}
                                    style={styles.inlineBtnSec}
                                    accessibilityRole="button"
                                    accessibilityLabel="Cancelar edición"
                                  >
                                    <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue}>
                                      Cancelar
                                    </TextoMinimal>
                                  </Pressable>
                                  <Pressable
                                    onPress={() => eliminarRep(key)}
                                    style={styles.inlineBtnIcon}
                                    accessibilityRole="button"
                                    accessibilityLabel="Eliminar repuesto"
                                  >
                                    <Trash2 size={16} color="#E58A8A" />
                                  </Pressable>
                                </View>
                              </View>
                            );
                          }
                          return (
                            <Pressable
                              key={key}
                              onPress={() => {
                                if (!editable) return;
                                const unit = redondearCLP(rep.precio_unitario_clp);
                                setEdicion({
                                  tipo: 'rep',
                                  id: key,
                                  nombre: rep.nombre || '',
                                  cantidad: String(Math.max(1, redondearCLP(rep.cantidad) || 1)),
                                  precio: unit > 0 ? String(unit) : '',
                                });
                              }}
                              disabled={!editable}
                              style={styles.itemRow}
                              accessibilityRole={editable ? 'button' : 'text'}
                              accessibilityLabel={`${rep.nombre}, ${sub != null ? formatearMontoCLP(sub) : 'Sin precio'}`}
                              testID={`cotizador-minimal-rep-${key}`}
                            >
                              <View style={styles.flex}>
                                <TextoMinimal size={16} color="#E4E4E7">
                                  {rep.nombre || 'Repuesto'}
                                </TextoMinimal>
                                <TextoMinimal size={13} color={MINIMAL.apagado} style={styles.unidad}>
                                  {Math.max(1, redondearCLP(rep.cantidad) || 1) === 1
                                    ? '1 unidad'
                                    : `${Math.max(1, redondearCLP(rep.cantidad) || 1)} unidades`}
                                </TextoMinimal>
                              </View>
                              <TextoMinimal
                                peso="medio"
                                size={16}
                                color={sub == null ? '#E2C27A' : MINIMAL.tinta}
                                style={styles.tabular}
                              >
                                {sub == null ? 'Sin precio' : formatearMontoCLP(sub)}
                              </TextoMinimal>
                            </Pressable>
                          );
                        })
                      )}
                      </SeccionDesplegableMinimal>
                    </View>

                    {cotizacion ? (
                    <DesgloseCotizacionMinimal
                      cotizacion={cotizacion}
                      soloTotales
                      ocultarTotal
                      style={styles.desgloseResultado}
                      testID="cotizador-minimal-desglose"
                    />
                    ) : null}

                    <View style={styles.totalBloque}>
                      <View style={styles.totalFila}>
                        <TextoMinimal size={17} color={MINIMAL.tenue}>
                          {canon?.totales_completos ? 'Total' : 'Total incompleto'}
                        </TextoMinimal>
                        <TextoMinimal
                          peso="semi"
                          size={estrecha ? 36 : 44}
                          style={[styles.totalGrande, styles.tabular]}
                          testID="cotizador-minimal-total"
                        >
                          {totalTexto}
                        </TextoMinimal>
                      </View>
                      {canon?.totales_completos ? (
                        <TextoMinimal size={13} color={MINIMAL.apagado} style={styles.totalNota}>
                          Precio final para el cliente, IVA incluido
                        </TextoMinimal>
                      ) : null}
                    </View>

                    {shareUrl ? (
                      <View style={styles.enviadaCard} testID="cotizador-minimal-enviada">
                        <EstadoPildora etiqueta="Cotización lista" tono="ok" />
                        <TextoMinimal size={14} color={MINIMAL.secundario}>
                          El link público ya está disponible para compartir con el cliente.
                        </TextoMinimal>
                      </View>
                    ) : null}

                    {errorIa ? (
                      <View style={styles.errorCard}>
                        <TextoMinimal size={14} color="#E58A8A">{errorIa}</TextoMinimal>
                      </View>
                    ) : null}
                  </View>
                </AparicionMinimal>
              ) : null}
            </ScrollView>

            {/* Composer del pedido, anclado abajo como en v1 */}
            {vistaActual === 'pedido' ? (
              <View style={styles.composerDock}>
                <View style={styles.composer}>
                  {escuchando ? (
                    <View style={styles.escuchandoRow}>
                      <View style={styles.pulsoPunto} />
                      <TextoMinimal size={13} color={MINIMAL.tenue}>Escuchando…</TextoMinimal>
                    </View>
                  ) : null}
                  <TextInput
                    value={pedidoTexto}
                    onChangeText={actualizarPedido}
                    placeholder="Describe el servicio"
                    placeholderTextColor="#8E8E95"
                    multiline
                    textAlignVertical="top"
                    style={[styles.composerInput, interCargada ? styles.inputInter : null]}
                    accessibilityLabel="Descripción del servicio"
                    testID="cotizador-minimal-pedido-input"
                  />
                  <View style={styles.crow}>
                    {dictadoDisponible ? (
                      <Pressable
                        onPress={toggleDictado}
                        style={[styles.mic, escuchando && styles.micActivo]}
                        accessibilityRole="button"
                        accessibilityLabel={escuchando ? 'Detener dictado' : 'Dictar por voz'}
                        testID="cotizador-minimal-dictar"
                      >
                        {escuchando ? (
                          <Square size={16} color={MINIMAL.sobreBlanco} strokeWidth={2} />
                        ) : (
                          <Mic size={20} color={MINIMAL.tinta} strokeWidth={1.7} />
                        )}
                      </Pressable>
                    ) : (
                      <View style={styles.mic} />
                    )}
                    {dictadoDisponible ? (
                      <TextoMinimal size={14} color="#9C9CA3" style={styles.miclbl}>
                        {escuchando ? 'Detener' : 'Dictar'}
                      </TextoMinimal>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        haptics.medio();
                        pedirDatosOEjecutar('generar');
                      }}
                      disabled={ocupado || !pedidoTexto.trim()}
                      style={[styles.gobtn, (ocupado || !pedidoTexto.trim()) && styles.btnDeshabilitado]}
                      accessibilityRole="button"
                      accessibilityLabel="Cotizar servicios"
                      testID="cotizador-minimal-cotizar"
                    >
                      <ArrowUp size={20} color={MINIMAL.sobreBlanco} strokeWidth={2.2} />
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}

            <View style={styles.footer}>
              {vistaActual === 'generando' ? (
                <Pressable
                  onPress={onCancelarBusqueda}
                  disabled={cancelandoBusqueda}
                  style={styles.btnSecundario}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar"
                  testID="cotizador-minimal-cancelar"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.tinta}>
                    {cancelandoBusqueda ? 'Cancelando…' : 'Cancelar'}
                  </TextoMinimal>
                </Pressable>
              ) : vistaActual === 'resultado' && cotizacion ? (
                shareUrl ? (
                  <>
                    <Pressable
                      onPress={() => onCompartirLink(shareUrl, cotizacion)}
                      style={styles.ctaBlanco}
                      accessibilityRole="button"
                      accessibilityLabel="Compartir por WhatsApp"
                      testID="cotizador-minimal-compartir"
                    >
                      <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                        Compartir por WhatsApp
                      </TextoMinimal>
                    </Pressable>
                    <Pressable
                      onPress={onCerrar}
                      style={styles.linkSecundario}
                      accessibilityRole="button"
                      accessibilityLabel="Listo"
                    >
                      <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
                        Listo
                      </TextoMinimal>
                    </Pressable>
                  </>
                ) : puedeEnviar ? (
                  puedeEnviarFirme ? (
                    <Pressable
                      onPress={() => {
                        haptics.medio();
                        onPedirEnviar('cotizacion');
                      }}
                      disabled={ocupado || accionBusy}
                      style={[
                        styles.ctaBlanco,
                        (ocupado || accionBusy) && styles.btnDeshabilitado,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Enviar cotización"
                      testID="cotizador-minimal-enviar"
                    >
                      <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                        {enviando ? 'Enviando…' : 'Enviar'}
                      </TextoMinimal>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={abrirSheetConfirmarPrecios}
                      disabled={ocupado || accionBusy}
                      style={[
                        styles.ctaBlanco,
                        (ocupado || accionBusy) && styles.btnDeshabilitado,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Confirmar precios"
                      testID="cotizador-minimal-confirmar-precios"
                    >
                      <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                        Confirmar precios ({pendientesPrecio})
                      </TextoMinimal>
                    </Pressable>
                  )
                ) : (
                  <Pressable
                    onPress={onCerrar}
                    style={styles.ctaBlanco}
                    accessibilityRole="button"
                    accessibilityLabel="Listo"
                  >
                    <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                      Listo
                    </TextoMinimal>
                  </Pressable>
                )
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>

        {menuPedido ? (
          <View style={styles.sheetOverlay} testID="cotizador-minimal-menu-pedido">
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuPedido(false)} accessibilityRole="button" accessibilityLabel="Cerrar opciones" />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.grab} />
              <Pressable
                onPress={() => {
                  setMenuPedido(false);
                  pedirDatosOEjecutar('blanco');
                }}
                style={styles.sheetItem}
                accessibilityRole="button"
                accessibilityLabel="Crear en blanco"
                testID="cotizador-minimal-crear-blanco"
              >
                <TextoMinimal peso="medio" size={16} color={MINIMAL.tenue}>
                  {creandoManual ? 'Creando borrador…' : 'Crear en blanco'}
                </TextoMinimal>
              </Pressable>
            </View>
          </View>
        ) : null}

        {datosSheet ? (
          <View style={styles.sheetOverlay} testID="cotizador-minimal-sheet-datos">
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setDatosSheet(false)} accessibilityRole="button" accessibilityLabel="Cerrar datos" />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.grab} />
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={22} style={styles.sheetTitulo}>Datos del cliente</TextoMinimal>
                <BotonIconoMinimal onPress={() => setDatosSheet(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" style={styles.sheetScroll}>
                    <View style={styles.datosCard}>
                      <View style={styles.datosHeader}>
                        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                          Cliente
                        </TextoMinimal>
                        <View style={styles.segmented}>
                          <Pressable
                            onPress={() => onClienteModoChange('manual')}
                            style={[
                              styles.segBtn,
                              clienteModo === 'manual' && styles.segBtnOn,
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: clienteModo === 'manual' }}
                            testID="cotizador-minimal-cliente-nuevo"
                          >
                            <TextoMinimal
                              peso="medio"
                              size={13}
                              color={clienteModo === 'manual' ? MINIMAL.sobreBlanco : MINIMAL.tenue}
                            >
                              Nuevo
                            </TextoMinimal>
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              onClienteModoChange('mensajes');
                              if (!contactoSeleccionado) setContactosSheet(true);
                            }}
                            style={[
                              styles.segBtn,
                              clienteModo === 'mensajes' && styles.segBtnOn,
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: clienteModo === 'mensajes' }}
                            testID="cotizador-minimal-cliente-mensajes"
                          >
                            <TextoMinimal
                              peso="medio"
                              size={13}
                              color={clienteModo === 'mensajes' ? MINIMAL.sobreBlanco : MINIMAL.tenue}
                            >
                              Mensajes
                            </TextoMinimal>
                          </Pressable>
                        </View>
                      </View>

                      {clienteModo === 'mensajes' ? (
                        contactoSeleccionado ? (
                          <View style={styles.contactoChip}>
                            <UserRound size={16} color={MINIMAL.tinta} strokeWidth={1.8} />
                            <TextoMinimal peso="medio" size={15} style={styles.flex} numberOfLines={1}>
                              {contactoSeleccionado.nombre || 'Cliente de mensajes'}
                            </TextoMinimal>
                            <Pressable
                              onPress={() => {
                                onLimpiarContacto();
                                setContactosSheet(true);
                              }}
                              style={styles.chipBtn}
                              accessibilityRole="button"
                              accessibilityLabel="Cambiar cliente"
                            >
                              <TextoMinimal size={13} color={MINIMAL.tenue}>Cambiar</TextoMinimal>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => setContactosSheet(true)}
                            style={styles.selectorBtn}
                            accessibilityRole="button"
                            accessibilityLabel="Elegir cliente de mensajes"
                          >
                            <TextoMinimal size={15} color={MINIMAL.tenue}>
                              Elegir de tus mensajes…
                            </TextoMinimal>
                            <ChevronRight size={18} color={MINIMAL.apagado} />
                          </Pressable>
                        )
                      ) : (
                        <View style={styles.datosInputs}>
                          <TextInput
                            value={clienteNombre}
                            onChangeText={onClienteNombreChange}
                            placeholder="Nombre del cliente *"
                            placeholderTextColor={MINIMAL.apagado}
                            style={[styles.campoInput, interCargada ? styles.inputInter : null]}
                            accessibilityLabel="Nombre del cliente"
                            testID="cotizador-minimal-cliente-nombre"
                          />
                          <TextInput
                            value={clienteTelefono}
                            onChangeText={onClienteTelefonoChange}
                            placeholder="Teléfono (opcional, 9 dígitos)"
                            placeholderTextColor={MINIMAL.apagado}
                            keyboardType="phone-pad"
                            style={[styles.campoInput, interCargada ? styles.inputInter : null]}
                            accessibilityLabel="Teléfono del cliente"
                            testID="cotizador-minimal-cliente-telefono"
                          />
                        </View>
                      )}

                      <View style={styles.separador} />

                      <View style={styles.datosHeader}>
                        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                          Lugar
                        </TextoMinimal>
                        <View style={styles.segmented}>
                          <Pressable
                            onPress={() => onModalidadChange('taller')}
                            style={[
                              styles.segBtn,
                              modalidad === 'taller' && styles.segBtnOn,
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: modalidad === 'taller' }}
                            testID="cotizador-minimal-lugar-taller"
                          >
                            <TextoMinimal
                              peso="medio"
                              size={13}
                              color={modalidad === 'taller' ? MINIMAL.sobreBlanco : MINIMAL.tenue}
                            >
                              En taller
                            </TextoMinimal>
                          </Pressable>
                          <Pressable
                            onPress={() => onModalidadChange('domicilio')}
                            style={[
                              styles.segBtn,
                              modalidad === 'domicilio' && styles.segBtnOn,
                            ]}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: modalidad === 'domicilio' }}
                            testID="cotizador-minimal-lugar-domicilio"
                          >
                            <TextoMinimal
                              peso="medio"
                              size={13}
                              color={modalidad === 'domicilio' ? MINIMAL.sobreBlanco : MINIMAL.tenue}
                            >
                              A domicilio
                            </TextoMinimal>
                          </Pressable>
                        </View>
                      </View>

                      {modalidad === 'domicilio' ? (
                        <View style={styles.domicilioWrap}>
                          <ChileAddressField
                            label="Dirección del servicio *"
                            value={direccion}
                            validated={direccionValidada}
                            onChangeText={onDireccionChange}
                            onValidatedChange={onDireccionValidadaChange}
                            placeholder="Ej. Av. Providencia 1200, Providencia"
                          />
                        </View>
                      ) : null}
                    </View>
                {errorIa ? (
                  <View style={styles.errorCard} testID="cotizador-minimal-error">
                    <TextoMinimal size={14} color="#E58A8A">{errorIa}</TextoMinimal>
                  </View>
                ) : null}
              </ScrollView>
              <Pressable
                onPress={confirmarDatos}
                disabled={ocupado || Boolean(faltanDatosCliente())}
                style={[styles.ctaBlanco, styles.sheetCta, (ocupado || Boolean(faltanDatosCliente())) && styles.btnDeshabilitado]}
                accessibilityRole="button"
                accessibilityLabel="Continuar"
                testID="cotizador-minimal-datos-continuar"
              >
                <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                  {accionDatos === 'blanco' ? 'Crear en blanco' : 'Cotizar servicios'}
                </TextoMinimal>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Hoja inferior: Acciones secundarias */}
        {accionesSheet && cotizacion ? (
          <View style={styles.sheetOverlay} testID="cotizador-minimal-sheet-acciones">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setAccionesSheet(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar opciones"
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={17}>Opciones</TextoMinimal>
                <BotonIconoMinimal onPress={() => setAccionesSheet(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>
              <Pressable
                onPress={() => {
                  setAccionesSheet(false);
                  onAbrirVistaPrevia();
                }}
                style={styles.sheetItem}
                accessibilityRole="button"
                accessibilityLabel="Vista previa del cliente"
              >
                <TextoMinimal peso="medio" size={16}>Vista previa del cliente</TextoMinimal>
              </Pressable>
              {editable && resumenPrecios.sinTienda > 0 ? (
                <Pressable
                  onPress={() => {
                    setAccionesSheet(false);
                    void handleBuscarPrecios();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Buscar precios faltantes"
                >
                  <TextoMinimal peso="medio" size={16}>Buscar precios faltantes</TextoMinimal>
                </Pressable>
              ) : null}
              {editable ? (
                <Pressable
                  onPress={() => {
                    setAccionesSheet(false);
                    agregarMo();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Agregar mano de obra"
                >
                  <TextoMinimal peso="medio" size={16}>Agregar mano de obra</TextoMinimal>
                </Pressable>
              ) : null}
              {editable ? (
                <Pressable
                  onPress={() => {
                    setAccionesSheet(false);
                    agregarRep();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Agregar repuesto"
                  testID="cotizador-minimal-agregar-repuesto"
                >
                  <TextoMinimal peso="medio" size={16}>Agregar repuesto</TextoMinimal>
                </Pressable>
              ) : null}
              {repuestosCobrados.length > 0 ? (
                <Pressable
                  onPress={() => setMargenAbierto((v) => !v)}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Costo y ganancia, solo taller"
                  accessibilityState={{ expanded: margenAbierto }}
                  testID="cotizador-minimal-margen-toggle"
                >
                  <TextoMinimal peso="medio" size={16}>Costo y ganancia · Solo taller</TextoMinimal>
                </Pressable>
              ) : null}
              {margenAbierto && repuestosCobrados.length > 0 ? (
                <View style={styles.margenDetalle} testID="cotizador-minimal-margen-detalle">
                  <View style={styles.margenRow}>
                    <TextoMinimal size={13} color={MINIMAL.servicio}>Costo repuestos</TextoMinimal>
                    <TextoMinimal peso="medio" size={13} style={styles.tabular}>
                      {margenResumen.costoTotal == null ? TEXTO_SIN_COSTO : textoMargenClp(margenResumen.costoTotal)}
                    </TextoMinimal>
                  </View>
                  <View style={styles.margenRow}>
                    <TextoMinimal size={13} color={MINIMAL.servicio}>Cobrado repuestos</TextoMinimal>
                    <TextoMinimal peso="medio" size={13} style={styles.tabular}>
                      {textoCobradoClp(margenResumen.cobradoTotal)}
                    </TextoMinimal>
                  </View>
                  <View style={styles.margenRow}>
                    <TextoMinimal size={13} color={MINIMAL.servicio}>Ganancia repuestos</TextoMinimal>
                    <TextoMinimal peso="semi" size={13} style={styles.tabular}>
                      {margenResumen.ganancia == null ? TEXTO_SIN_COSTO : textoMargenClp(margenResumen.ganancia)}
                    </TextoMinimal>
                  </View>
                </View>
              ) : null}
              <Pressable
                onPress={() => {
                  setAccionesSheet(false);
                  onAbrirEditorCompleto();
                }}
                style={styles.sheetItem}
                accessibilityRole="button"
                accessibilityLabel="Abrir editor completo"
                testID="cotizador-minimal-abrir-editor"
              >
                <TextoMinimal peso="medio" size={16}>Abrir editor completo</TextoMinimal>
              </Pressable>
              {cotizacion.estado === 'borrador' ? (
                <Pressable
                  onPress={() => {
                    setAccionesSheet(false);
                    onDescartarBorrador();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Descartar borrador"
                  testID="cotizador-minimal-descartar"
                >
                  <TextoMinimal peso="medio" size={16} color="#E58A8A">
                    Descartar borrador
                  </TextoMinimal>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Hoja inferior: Confirmar precios pendientes */}
        {confirmarPreciosSheet && cotizacion ? (
          <View style={styles.sheetOverlay} testID="cotizador-minimal-sheet-precios">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setConfirmarPreciosSheet(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar confirmación de precios"
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={17}>Confirmar precios</TextoMinimal>
                <BotonIconoMinimal onPress={() => setConfirmarPreciosSheet(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>
              <ScrollView style={styles.sheetScroll} keyboardShouldPersistTaps="handled">
                {pendientesLista.map((p) => {
                  const rep = repuestos.find((r) => String(r.id) === String(p.id));
                  if (!rep) return null;
                  const val = preciosManual[String(p.id)] ?? '';
                  return (
                    <View key={String(p.id)} style={styles.confirmRow}>
                      <TextoMinimal peso="medio" size={15}>{p.nombre}</TextoMinimal>
                      <View style={styles.confirmInputs}>
                        <TextInput
                          value={val}
                          onChangeText={(t) =>
                            setPreciosManual((prev) => ({
                              ...prev,
                              [String(p.id)]: t.replace(/\D/g, ''),
                            }))
                          }
                          placeholder="Precio CLP"
                          placeholderTextColor={MINIMAL.apagado}
                          keyboardType="number-pad"
                          style={[
                            styles.campoInput,
                            styles.flex,
                            interCargada ? styles.inputInter : null,
                          ]}
                          accessibilityLabel={`Precio para ${p.nombre}`}
                        />
                        <Pressable
                          onPress={() => void handleConfirmarPrecio(rep, val)}
                          disabled={accionBusy}
                          style={styles.inlineBtnGuardar}
                          accessibilityRole="button"
                          accessibilityLabel={`Fijar precio de ${p.nombre}`}
                        >
                          <TextoMinimal peso="semi" size={14} color={MINIMAL.sobreBlanco}>
                            Fijar
                          </TextoMinimal>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        ) : null}

        {/* Hoja inferior: Elegir contacto desde mensajes */}
        {contactosSheet ? (
          <View style={styles.sheetOverlay} testID="cotizador-minimal-sheet-contactos">
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setContactosSheet(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar lista de clientes"
            />
            <View style={[styles.sheetCard, { paddingBottom: Math.max(insets.bottom, 20) }]}>
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={17}>Clientes en mensajes</TextoMinimal>
                <BotonIconoMinimal onPress={() => setContactosSheet(false)} label="Cerrar">
                  <X size={18} color={MINIMAL.tinta} />
                </BotonIconoMinimal>
              </View>
              <ScrollView style={styles.sheetScroll}>
                {contactos.length === 0 ? (
                  <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.vacioLinea}>
                    No hay conversaciones recientes. Puedes usar Cliente nuevo.
                  </TextoMinimal>
                ) : (
                  contactos.slice(0, 20).map((c) => (
                    <Pressable
                      key={c.conversationId}
                      onPress={() => {
                        onSeleccionarContacto(c);
                        setContactosSheet(false);
                      }}
                      style={styles.sheetItem}
                      accessibilityRole="button"
                      accessibilityLabel={c.nombre || 'Cliente'}
                    >
                      <TextoMinimal peso="medio" size={16}>
                        {c.nombre || `${c.canal} · sin nombre`}
                      </TextoMinimal>
                    </Pressable>
                  ))
                )}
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
    paddingHorizontal: 24,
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
    marginHorizontal: -8,
  },
  topSpacer: {
    width: 44,
    height: 44,
  },
  steps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBar: {
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#2A2A2E',
  },
  stepBarOn: {
    backgroundColor: MINIMAL.tinta,
  },
  stepTexto: {
    marginLeft: 6,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 40,
  },
  vehiculoPill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 22,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    marginTop: 8,
  },
  bloque: {
    gap: 16,
  },
  h1: {
    letterSpacing: -1,
    lineHeight: 38,
  },
  h1Inline: {
    letterSpacing: -1,
    lineHeight: 38,
  },
  composerCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    padding: 18,
    gap: 12,
  },
  escuchandoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  puntoVivo: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MINIMAL.tinta,
  },
  composerInput: {
    minHeight: 52,
    fontSize: 18,
    lineHeight: 24,
    color: MINIMAL.tinta,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  composerTools: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MINIMAL.borde,
  },
  toolBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: MINIMAL.elevado,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toolBtnActivo: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
  datosCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 16,
    gap: 12,
  },
  datosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: MINIMAL.fondo,
    borderRadius: 999,
    padding: 3,
    gap: 4,
  },
  segBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnOn: {
    backgroundColor: MINIMAL.blanco,
  },
  datosInputs: {
    gap: 10,
  },
  campoInput: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: MINIMAL.fondo,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: MINIMAL.tinta,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  inputInter: {
    fontFamily: 'Inter_400Regular',
  },
  contactoChip: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: MINIMAL.fondo,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  chipBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  selectorBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: MINIMAL.fondo,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  separador: {
    height: 1,
    backgroundColor: MINIMAL.borde,
  },
  domicilioWrap: {
    backgroundColor: '#18181B',
    borderRadius: 14,
    padding: 10,
  },
  errorCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(229,138,138,0.32)',
    padding: 14,
  },
  burbujaPedido: {
    alignSelf: 'flex-end',
    maxWidth: 290,
    marginTop: 22,
    backgroundColor: '#1E1E22',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 6,
    paddingHorizontal: 17,
    paddingVertical: 13,
  },
  burbujaTexto: {
    lineHeight: 23,
  },
  lineaGenerando: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 26,
    paddingHorizontal: 2,
  },
  entendidoCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
  },
  okDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#242428',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entendidoSub: {
    marginTop: 4,
    lineHeight: 20,
  },
  pregunta: {
    marginTop: 8,
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  respuestas: {
    gap: 10,
  },
  respuestaBtn: {
    minHeight: 54,
    borderRadius: 27,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MINIMAL.tarjetaActiva,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingLeft: 18,
    paddingRight: 6,
    minHeight: 60,
  },
  replyInput: {
    flex: 1,
    fontSize: 16,
    color: MINIMAL.tinta,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  replySend: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  avisoCard: {
    backgroundColor: 'rgba(226,194,122,0.10)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,194,122,0.24)',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sugerenciasCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 18,
    gap: 12,
  },
  sugItem: {
    gap: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MINIMAL.borde,
  },
  sugTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  sugAcciones: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  sugBtnPrim: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: MINIMAL.elevado,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sugBtnSec: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 20,
    gap: 4,
  },
  serviceHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  catLabel: {
    marginTop: 14,
    marginBottom: 4,
  },
  itemRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  vacioLinea: {
    paddingVertical: 8,
  },
  addRowBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  inlineEditor: {
    backgroundColor: MINIMAL.tarjetaActiva,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 12,
    gap: 10,
    marginVertical: 6,
  },
  editDosCols: {
    flexDirection: 'row',
    gap: 10,
  },
  colCant: {
    width: 76,
    textAlign: 'center',
  },
  inlineAcciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  inlineBtnGuardar: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineBtnSec: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: MINIMAL.elevado,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inlineBtnIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  margenBloque: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MINIMAL.borde,
  },
  margenToggle: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  margenDetalle: {
    gap: 6,
    paddingTop: 6,
  },
  margenRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summary: {
    paddingHorizontal: 2,
    paddingTop: 4,
    paddingBottom: 6,
    gap: 8,
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  ivaSub: {
    marginTop: 4,
  },
  totalNum: {
    letterSpacing: -1.2,
    lineHeight: 40,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  enviadaCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(111,211,154,0.22)',
    padding: 16,
    gap: 8,
  },
  footer: {
    paddingTop: 10,
    gap: 6,
    marginHorizontal: -4,
  },
  ctaBlanco: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  btnDeshabilitado: {
    opacity: 0.4,
  },
  linkSecundario: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  medida: {
    width: '100%',
  },
  medidaAbsoluta: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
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
    paddingTop: 16,
    maxHeight: '72%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sheetScroll: {
    maxHeight: 340,
  },
  sheetItem: {
    minHeight: 52,
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: MINIMAL.borde,
  },
  confirmRow: {
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: MINIMAL.borde,
  },
  confirmInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  h1Pedido: {
    marginTop: 26,
    fontSize: 36,
    lineHeight: 39,
    letterSpacing: -1.08,
  },
  sugs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 24,
  },
  sugChip: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  composerDock: {
    marginHorizontal: -8,
    paddingHorizontal: 0,
    paddingBottom: 4,
    paddingTop: 8,
  },
  composer: {
    backgroundColor: '#16161A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderRadius: 28,
    paddingTop: 18,
    paddingRight: 14,
    paddingBottom: 12,
    paddingLeft: 20,
  },
  crow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  mic: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#222226',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micActivo: {
    backgroundColor: '#F5F5F7',
  },
  miclbl: {
    marginLeft: 10,
  },
  gobtn: {
    marginLeft: 'auto',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F5F5F7',
    alignItems: 'center',
    justifyContent: 'center',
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
    backgroundColor: '#F5F5F7',
  },
  btnSecundario: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultado: {
    gap: 0,
  },
  svcTitle: {
    marginTop: 22,
    letterSpacing: -0.65,
    lineHeight: 32,
  },
  brk: {
    marginTop: 18,
  },
  desgloseResultado: {
    marginTop: 14,
  },
  brkH: {
    marginTop: 18,
    marginBottom: 4,
    letterSpacing: 0.26,
  },
  unidad: {
    marginTop: 2,
  },
  totalBloque: {
    marginTop: 30,
  },
  totalFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
  },
  totalGrande: {
    letterSpacing: -1.3,
    lineHeight: 48,
  },
  totalNota: {
    marginTop: 4,
    textAlign: 'right',
  },
  grab: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#4A4A50',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitulo: {
    letterSpacing: -0.5,
  },
  sheetCta: {
    marginTop: 14,
  },
});

export default CotizadorPasoMinimal;
