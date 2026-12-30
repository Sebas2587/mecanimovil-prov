import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react-native';
import { CajaAlta } from '@/components/caja/CajaAlta';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { useAuth } from '@/context/AuthContext';
import { consultarCaja, registrarCobro } from '@/services/cajaTallerService';
import {
  anclaGuardada,
  claveParaIntento,
  construirCuerpoCobro,
  duenoCaja,
  esFalloCaja,
  etiquetaAncla,
  falloDesdeRespuesta,
  fechaSantiago,
  guardarIntentoIncierto,
  leerIntentoIncierto,
  mensajeResultadoAmbiguo,
  resultadoAmbiguo,
  validarAltaCaja,
  type CasoCaja,
  type CuerpoCobro,
  type FalloCaja,
  type IntentoCaja,
  type MovimientoCaja,
} from '@/utils/cajaTaller';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { haptics } from '@/utils/haptics';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

export function fechaAbonoLegible(fecha: string | null | undefined): string {
  if (!fecha) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fecha));
  if (m) {
    const mes = Number(m[2]);
    const dia = Number(m[3]);
    if (mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31) return String(dia) + ' ' + MESES[mes - 1];
  }
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '';
  return String(d.getDate()) + ' ' + MESES[d.getMonth()];
}

/** Monto abonado real: el neto del caso si la caja lo entrega; si no, las entradas contabilizadas. */
export function montoAbonado(cobro: CobroCitaCaja): number {
  if (cobro.caso && cobro.caso.neto_acumulado_clp != null) return cobro.caso.neto_acumulado_clp;
  return cobro.abonos.filter((m) => m.contabiliza_clp).reduce((acc, m) => acc + m.monto_clp, 0);
}

export type CobroCitaCaja = {
  cargando: boolean;
  error: boolean;
  caso: CasoCaja | null;
  /** Saldo pendiente real del caso; null si la caja no lo conoce. */
  saldoPendiente: number | null;
  abonos: MovimientoCaja[];
  pagado: boolean;
  recargar: () => Promise<void>;
};

function rangoAmplio(ahora = new Date()): { desde: string; hasta: string } {
  const hasta = fechaSantiago(ahora);
  const inicio = new Date(ahora.getTime() - 360 * 86_400_000);
  return { desde: fechaSantiago(inicio), hasta };
}

export function useCobroCitaCaja(citaId: number, enabled: boolean): CobroCitaCaja {
  const [cargando, setCargando] = useState(enabled);
  const [error, setError] = useState(false);
  const [caso, setCaso] = useState<CasoCaja | null>(null);
  const [movimientos, setMovimientos] = useState<MovimientoCaja[]>([]);

  const recargar = useCallback(async () => {
    if (!enabled) return;
    setCargando(true);
    try {
      const { desde, hasta } = rangoAmplio();
      const libro = await consultarCaja({
        desde,
        hasta,
        granularidad: 'mes',
        anclaTipo: 'cita',
        anclaId: String(citaId),
        pageSize: 100,
      });
      const propio = (libro.casos?.results ?? []).find(
        (c) => String(c.ancla_tipo) === 'cita' && String(c.ancla_id) === String(citaId),
      ) ?? null;
      const movs = (libro.movimientos?.results ?? []).filter(
        (m) => String(m.ancla_tipo) === 'cita' && String(m.ancla_id) === String(citaId),
      );
      setCaso(propio);
      setMovimientos(movs);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setCargando(false);
    }
  }, [citaId, enabled]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const saldoPendiente = caso && caso.saldo_conocido && caso.saldo_clp != null ? caso.saldo_clp : null;
  const abonos = useMemo(
    () => movimientos.filter((m) => m.tipo === 'entrada'),
    [movimientos],
  );
  const pagado = Boolean(caso && (caso.estado_pago === 'pagado' || (saldoPendiente != null && saldoPendiente <= 0 && abonos.length > 0)));

  return { cargando, error, caso, saldoPendiente, abonos, pagado, recargar };
}



type Props = {
  visible: boolean;
  citaId: number;
  cobro: CobroCitaCaja;
  vehiculo?: string;
  patente?: string;
  folio?: string;
  onCerrar: () => void;
  onRegistrado: () => void;
};

function saldoInicial(saldo: number | null): string {
  return saldo != null && saldo > 0 ? String(Math.round(saldo)) : '';
}

/** Quita solo el formato de pesos ($ y separadores de miles). Lo demás llega tal cual a la validación. */
function montoSinFormato(texto: string): string {
  const t = texto.trim();
  const sinSigno = t.startsWith('$') ? t.slice(1).trim() : t;
  if (/^\d+$/.test(sinSigno)) return sinSigno;
  if (/^\d{1,3}(\.\d{3})+$/.test(sinSigno)) return sinSigno.replace(/\./g, '');
  return sinSigno;
}

function mostrarMonto(digitos: string): string {
  if (!digitos) return '';
  if (/^\d+$/.test(digitos)) return formatearMontoCLP(digitos);
  return digitos;
}

function errorSimple(fallo: FalloCaja): string {
  if (resultadoAmbiguo(fallo.status)) {
    return 'No pudimos confirmar si el cobro quedó guardado. Reintenta con el mismo monto: no se cobrará dos veces.';
  }
  if (fallo.code === 'sobrepago') return 'Este monto es mayor que lo que falta por pagar.';
  if (fallo.clase === 'sin_permiso') return 'No tienes permiso para registrar cobros.';
  if (fallo.clase === 'ancla_ajena' || fallo.clase === 'api_ausente') return 'No pudimos registrar el cobro de esta orden.';
  if (fallo.clase === 'conflicto') return 'Este cobro cambió o ya fue registrado. Cierra esta ventana y revisa la orden.';
  if (fallo.code === 'fecha_invalida') return 'No pudimos registrar el cobro con la fecha de hoy.';
  return 'No se pudo registrar el cobro. Revisa el monto e inténtalo de nuevo.';
}

function avisoSimple(aviso: string): string {
  if (aviso === 'El monto tiene que ser un entero en pesos.') return 'Ingresa un monto en pesos, sin decimales.';
  if (aviso === 'El cobro tiene que ser mayor a cero.') return 'Ingresa un monto mayor a $0.';
  return 'No se pudo registrar el cobro. Revisa el monto e inténtalo de nuevo.';
}

export function CobroCitaCajaSheet({
  visible,
  citaId,
  cobro,
  vehiculo,
  patente,
  folio,
  onCerrar,
  onRegistrado,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const inter = useContext(FuenteMinimalContext);
  const { esMecanicoEquipo, usuario, estadoProveedor } = useAuth();
  const puedeRegistrar = !esMecanicoEquipo;
  const dueno = duenoCaja(usuario?.id, (estadoProveedor as { proveedor_id?: unknown } | null)?.proveedor_id);
  const [formulario, setFormulario] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falloAlta, setFalloAlta] = useState<FalloCaja | null>(null);
  const [intentoIncierto, setIntentoIncierto] = useState<IntentoCaja<CuerpoCobro> | null>(
    () => leerIntentoIncierto(dueno),
  );
  const [notaServidor, setNotaServidor] = useState<string | null>(null);
  const [monto, setMonto] = useState(() => {
    const previo = leerIntentoIncierto(dueno);
    return previo ? String(previo.cuerpo.monto_clp) : saldoInicial(cobro.saldoPendiente);
  });
  const [editado, setEditado] = useState(false);
  const [confirmarSobrepago, setConfirmarSobrepago] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [verAbonos, setVerAbonos] = useState(false);
  const [registrado, setRegistrado] = useState(false);
  const enviandoRef = useRef(false);
  const completadoRef = useRef(false);
  const intentoRef = useRef<IntentoCaja<CuerpoCobro> | null>(null);

  useEffect(() => {
    if (!visible) {
      setFormulario(false);
      return;
    }
    const previo = leerIntentoIncierto(dueno);
    setIntentoIncierto(previo);
    intentoRef.current = previo;
    if (previo) setMonto(String(previo.cuerpo.monto_clp));
    setFalloAlta(null);
    setNotaServidor(null);
    void cobro.recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Si el saldo llega o se actualiza antes de que la persona edite, se usa el saldo real.
  useEffect(() => {
    if (editado || intentoIncierto || enviandoRef.current || completadoRef.current) return;
    setMonto(saldoInicial(cobro.saldoPendiente));
  }, [cobro.saldoPendiente, editado, intentoIncierto]);

  const motivoGenerado = (valor: number): string => {
    const numero = folio || String(citaId);
    const parcial = cobro.saldoPendiente != null && valor > 0 && valor < cobro.saldoPendiente;
    return (parcial ? 'Abono' : 'Cobro') + ' orden N.º ' + numero;
  };

  const campos = {
    anclaTipo: 'cita' as const,
    anclaId: String(citaId),
    tipo: 'entrada' as const,
    componente: 'total' as const,
    monto,
    fecha: fechaSantiago(),
    origenId: '',
    motivo: motivoGenerado(Number(monto)),
    confirmarSobrepago,
  };

  const inicial = useMemo((): CuerpoCobro => ({
    ancla_tipo: 'cita',
    ancla_id: String(citaId),
    tipo: 'entrada',
    componente: 'total',
    monto_clp: cobro.saldoPendiente != null && cobro.saldoPendiente > 0 ? Math.round(cobro.saldoPendiente) : 0,
    fecha_efectiva: fechaSantiago(),
    movimiento_origen_id: null,
    motivo: '',
    confirmar_sobrepago: false,
  }), [citaId, cobro.saldoPendiente]);

  const cerrar = useCallback(() => {
    if (enviandoRef.current) return;
    onCerrar();
  }, [onCerrar]);

  const confirmar = useCallback(async (cuerpo: CuerpoCobro) => {
    if (enviandoRef.current || completadoRef.current || !puedeRegistrar) return;
    const previo = leerIntentoIncierto(dueno) ?? intentoRef.current;
    const intento = claveParaIntento(previo, cuerpo);
    intentoRef.current = intento;
    enviandoRef.current = true;
    setEnviando(true);
    const guardar = (siguiente: IntentoCaja<CuerpoCobro> | null) => {
      const fijo = siguiente?.incierto ? siguiente : null;
      guardarIntentoIncierto(dueno, fijo);
      intentoRef.current = fijo;
      setIntentoIncierto(fijo);
    };
    try {
      const guardado = await registrarCobro(intento.cuerpo, intento.clave);
      guardar(null);
      completadoRef.current = true;
      setRegistrado(true);
      const ancla = anclaGuardada(intento.cuerpo, guardado);
      setFalloAlta(null);
      setFormulario(false);
      haptics.exito();
      await cobro.recargar();
      onRegistrado();
      if (ancla.distinta) {
        setNotaServidor('El cobro quedó registrado en el trabajo vinculado (' + etiquetaAncla(ancla.ancla_tipo, ancla.ancla_id).toLowerCase() + ').');
      } else {
        onCerrar();
      }
    } catch (error) {
      const falloEnvio = esFalloCaja(error) ? error : falloDesdeRespuesta(null, null);
      if (resultadoAmbiguo(falloEnvio.status)) guardar({ ...intento, incierto: true });
      else guardar(null);
      setFalloAlta(resultadoAmbiguo(falloEnvio.status)
        ? { ...falloEnvio, mensaje: mensajeResultadoAmbiguo(falloEnvio.status) }
        : falloEnvio);
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }, [cobro, dueno, onCerrar, onRegistrado, puedeRegistrar]);

  if (!visible) return null;

  const inciertoOtroCaso = Boolean(
    intentoIncierto
    && (intentoIncierto.cuerpo.ancla_tipo !== 'cita' || intentoIncierto.cuerpo.ancla_id !== String(citaId)),
  );

  // Una devolución pendiente se reintenta en el formulario completo, donde se distingue del cobro.
  const pendienteAvanzado = Boolean(intentoIncierto && (intentoIncierto.cuerpo.tipo !== 'entrada' || intentoIncierto.cuerpo.componente !== 'total'));

  if (puedeRegistrar && (formulario || inciertoOtroCaso || pendienteAvanzado)) {
    return (
      <CajaAlta
        oscuro
        visible
        modo="cobro"
        enviando={enviando}
        fallo={falloAlta}
        cobroInicial={intentoIncierto?.cuerpo ?? (
          /^\d+$/.test(monto)
            ? { ...inicial, monto_clp: Number(monto), motivo: campos.motivo }
            : { ...inicial, monto_clp: 0, motivo: motivoGenerado(0) }
        )}
        edicionBloqueada={Boolean(intentoIncierto)}
        onCerrar={() => {
          if (enviandoRef.current) return;
          if (intentoIncierto) {
            onCerrar();
            return;
          }
          setFormulario(false);
        }}
        onConfirmarCobro={(cuerpo) => { void confirmar(cuerpo); }}
        onConfirmarCosto={() => undefined}
      />
    );
  }

  const cambiarMonto = (texto: string) => {
    if (enviandoRef.current || intentoIncierto || completadoRef.current) return;
    setEditado(true);
    let siguiente = montoSinFormato(texto);
    if (/^\d+$/.test(monto) && texto === '$') siguiente = '';
    const anterior = mostrarMonto(monto);
    // Si se borra solo un punto de miles, se elimina también el dígito contiguo.
    if (/^\d+$/.test(monto) && texto.length === anterior.length - 1 && anterior.replace(/\./g, '') === texto.replace(/\./g, '')) {
      let i = 0;
      while (i < texto.length && anterior[i] === texto[i]) i++;
      if (anterior[i] === '.') {
        const antes = anterior.slice(0, i).replace(/\D/g, '').length;
        if (antes > 0) siguiente = monto.slice(0, antes - 1) + monto.slice(antes);
      }
    }
    setMonto(siguiente);
    setAviso(null);
    if (falloAlta && !resultadoAmbiguo(falloAlta.status)) {
      setFalloAlta(null);
      setConfirmarSobrepago(false);
    }
  };

  const errorValidacion = validarAltaCaja('cobro', campos);
  const requiereSobrepago = falloAlta?.code === 'sobrepago';
  const bloqueado = enviando
    || registrado
    || (!intentoIncierto && (Boolean(errorValidacion) || cobro.cargando))
    || (requiereSobrepago && !confirmarSobrepago);

  const enviar = () => {
    if (!puedeRegistrar || enviandoRef.current || completadoRef.current) return;
    if (intentoIncierto) {
      void confirmar(intentoIncierto.cuerpo);
      return;
    }
    if (cobro.cargando) return;
    const problema = validarAltaCaja('cobro', campos);
    if (problema) {
      setAviso(avisoSimple(problema));
      return;
    }
    if (requiereSobrepago && !confirmarSobrepago) return;
    void confirmar(construirCuerpoCobro(campos));
  };

  const abonado = montoAbonado(cobro);
  const textoAbonado = abonado > 0 ? 'Abonado ' + formatearMontoCLP(abonado) : '';
  const armarContexto = (id: string) => [id, textoAbonado].filter(Boolean).join(' · ');
  // Una sola línea: si no caben el vehículo y la patente, se muestra solo uno.
  const maxContexto = width < 360 ? 38 : Math.min(width, 520) < 400 ? 46 : 64;
  const opcionesContexto = [
    [vehiculo, patente].filter(Boolean).join(' · '),
    vehiculo || '',
    patente || '',
  ].filter(Boolean).map(armarContexto);
  const contexto = opcionesContexto.find((c) => c.length <= maxContexto)
    || opcionesContexto[opcionesContexto.length - 1]
    || textoAbonado;

  const valorMostrado = intentoIncierto ? String(intentoIncierto.cuerpo.monto_clp) : monto;
  const valorNumero = /^\d+$/.test(valorMostrado) ? Number(valorMostrado) : 0;
  const etiqueta = intentoIncierto
    ? 'Reintentar cobro ' + formatearMontoCLP(valorNumero)
    : valorNumero > 0
      ? 'Confirmar cobro ' + formatearMontoCLP(valorNumero)
      : 'Confirmar cobro';

  const largo = mostrarMonto(valorMostrado).length;
  const tamano = largo > 11 ? (width < 360 ? 32 : 38) : largo > 8 ? (width < 360 ? 38 : 44) : (width < 360 ? 44 : 52);

  let detalle: string | null = null;
  if (cobro.saldoPendiente == null) {
    if (!cobro.cargando) detalle = cobro.error
      ? 'No pudimos consultar cuánto falta por pagar. Ingresa el monto.'
      : 'No sabemos cuánto falta por pagar. Ingresa el monto.';
  } else if (valorNumero > 0 && valorNumero < cobro.saldoPendiente) {
    detalle = 'Quedarán ' + formatearMontoCLP(cobro.saldoPendiente - valorNumero);
  } else if (valorNumero > cobro.saldoPendiente && !requiereSobrepago) {
    detalle = 'Supera el saldo de ' + formatearMontoCLP(cobro.saldoPendiente);
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cerrar}>
      <KeyboardAvoidingView style={s.fondo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessibilityRole="button" accessibilityLabel="Cerrar cobro" />
        <View style={[s.hoja, { paddingBottom: Math.max(insets.bottom, 16) }]} testID="orden-minimal-cobro-sheet">
          <View style={s.asa} />
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={s.contenido}>
            <View style={s.cabecera}>
              <TextoMinimal peso="semi" size={22} accessibilityRole="header">Cobrar</TextoMinimal>
              <Pressable onPress={cerrar} disabled={enviando} style={s.cerrar} accessibilityRole="button" accessibilityLabel="Cerrar">
                <X size={20} color={MINIMAL.tenue} strokeWidth={1.8} />
              </Pressable>
            </View>

            {puedeRegistrar ? (
              <>
                <View style={s.centro}>
                  <TextInput
                    value={mostrarMonto(valorMostrado)}
                    onChangeText={cambiarMonto}
                    editable={!enviando && !registrado && !intentoIncierto}
                    keyboardType="number-pad"
                    inputMode="numeric"
                    selectTextOnFocus
                    placeholder="$0"
                    placeholderTextColor={MINIMAL.apagado}
                    selectionColor={MINIMAL.tinta}
                    accessibilityLabel="Monto a cobrar"
                    testID="orden-minimal-cobro-monto"
                    maxLength={18}
                    style={[
                      s.monto,
                      { fontSize: tamano },
                      inter ? { fontFamily: MINIMAL_FUENTE.semi } : { fontWeight: '600' },
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                    ]}
                  />
                  {contexto ? (
                    <TextoMinimal size={14} color={MINIMAL.tenue} numberOfLines={1} style={s.textoCentro} testID="orden-minimal-cobro-contexto">
                      {contexto}
                    </TextoMinimal>
                  ) : null}
                  {detalle && !registrado ? (
                    <TextoMinimal size={13} color={MINIMAL.apagado} style={s.textoCentro} testID="orden-minimal-cobro-detalle">
                      {detalle}
                    </TextoMinimal>
                  ) : null}
                </View>

                {cobro.abonos.length > 0 ? (
                  <View>
                    <Pressable
                      onPress={() => setVerAbonos((v) => !v)}
                      style={s.desplegar}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: verAbonos }}
                      accessibilityLabel="Abonos anteriores"
                      testID="orden-minimal-cobro-abonos"
                    >
                      <TextoMinimal size={14} color={MINIMAL.tenue}>Abonos anteriores</TextoMinimal>
                      {verAbonos
                        ? <ChevronDown size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
                        : <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.8} />}
                    </Pressable>
                    {verAbonos ? cobro.abonos.map((m) => (
                      <View key={m.id} style={s.fila}>
                        <TextoMinimal size={14} color={MINIMAL.secundario}>
                          {[fechaAbonoLegible(m.fecha_local || m.fecha_efectiva), m.motivo?.trim()].filter(Boolean).join(' · ')}
                        </TextoMinimal>
                        <TextoMinimal peso="medio" size={15}>{formatearMontoCLP(m.monto_clp)}</TextoMinimal>
                      </View>
                    )) : null}
                  </View>
                ) : null}

                {aviso ? <TextoMinimal size={14} color="#E58A8A" style={s.textoCentro}>{aviso}</TextoMinimal> : null}
                {!falloAlta && intentoIncierto ? (
                  <TextoMinimal size={14} color="#E58A8A" style={s.textoCentro}>
                    No pudimos confirmar si el cobro quedó guardado. Reintenta con el mismo monto: no se cobrará dos veces.
                  </TextoMinimal>
                ) : null}
                {falloAlta ? (
                  <TextoMinimal size={14} color="#E58A8A" style={s.textoCentro} testID="orden-minimal-cobro-error">
                    {errorSimple(falloAlta)}
                  </TextoMinimal>
                ) : null}
                {requiereSobrepago ? (
                  <Pressable
                    onPress={() => setConfirmarSobrepago((actual) => !actual)}
                    disabled={enviando}
                    style={s.sobrepago}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: confirmarSobrepago }}
                    accessibilityLabel="Confirmar que se cobre más de lo pendiente"
                    testID="orden-minimal-cobro-sobrepago"
                  >
                    <View style={[s.casilla, confirmarSobrepago && s.casillaMarcada]}>
                      {confirmarSobrepago ? <Check size={14} color={MINIMAL.sobreBlanco} strokeWidth={2.4} /> : null}
                    </View>
                    <TextoMinimal size={14} style={s.crece}>Quiero cobrar más de lo pendiente</TextoMinimal>
                  </Pressable>
                ) : null}
                {notaServidor ? <TextoMinimal size={14} color={MINIMAL.tenue} style={s.textoCentro}>{notaServidor}</TextoMinimal> : null}

                <Pressable
                  onPress={enviar}
                  disabled={bloqueado}
                  style={({ pressed }) => [s.primario, pressed && { opacity: 0.85 }, bloqueado && !enviando && s.deshabilitado]}
                  accessibilityRole="button"
                  accessibilityLabel={etiqueta}
                  accessibilityState={{ disabled: bloqueado, busy: enviando }}
                  testID="orden-minimal-confirmar-cobro"
                >
                  {enviando ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : (
                    <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco} numberOfLines={1}>{etiqueta}</TextoMinimal>
                  )}
                </Pressable>

                {!intentoIncierto && !registrado ? (
                  <Pressable
                    onPress={() => setFormulario(true)}
                    disabled={enviando}
                    style={s.mas}
                    accessibilityRole="button"
                    accessibilityLabel="Más opciones"
                    testID="orden-minimal-abrir-caja"
                  >
                    <TextoMinimal size={13} color={MINIMAL.apagado}>Más opciones</TextoMinimal>
                  </Pressable>
                ) : null}
              </>
            ) : (
              <TextoMinimal size={14} color={MINIMAL.tenue} style={s.textoCentro}>Solo el taller puede registrar cobros.</TextoMinimal>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  hoja: {
    backgroundColor: MINIMAL.tarjeta,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '92%',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  contenido: { gap: 12 },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 4 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  centro: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  monto: { width: '100%', minHeight: 68, textAlign: 'center', color: MINIMAL.tinta, paddingVertical: 4, letterSpacing: -1 },
  textoCentro: { textAlign: 'center', maxWidth: '100%' },
  desplegar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, gap: 12 },
  sobrepago: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: MINIMAL.elevado,
  },
  casilla: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: MINIMAL.tenue, alignItems: 'center', justifyContent: 'center' },
  casillaMarcada: { backgroundColor: MINIMAL.blanco, borderColor: MINIMAL.blanco },
  crece: { flex: 1, minWidth: 0 },
  primario: {
    marginTop: 4,
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  deshabilitado: { opacity: 0.4 },
  mas: { minHeight: 44, minWidth: 44, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
