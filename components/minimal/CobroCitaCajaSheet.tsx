import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { CajaAlta } from '@/components/caja/CajaAlta';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { useAuth } from '@/context/AuthContext';
import { consultarCaja, registrarCobro } from '@/services/cajaTallerService';
import {
  anclaGuardada,
  claveParaIntento,
  duenoCaja,
  esFalloCaja,
  etiquetaAncla,
  falloDesdeRespuesta,
  fechaSantiago,
  guardarIntentoIncierto,
  leerIntentoIncierto,
  mensajeResultadoAmbiguo,
  resultadoAmbiguo,
  type CasoCaja,
  type CuerpoCobro,
  type FalloCaja,
  type IntentoCaja,
  type MovimientoCaja,
} from '@/utils/cajaTaller';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { haptics } from '@/utils/haptics';

/**
 * Cobro de una cita usando el flujo existente de la Caja del taller:
 * mismo formulario (CajaAlta: revisión antes de enviar, validaciones, sobrepago),
 * misma Idempotency-Key por intento y mismo manejo de envíos sin respuesta.
 * El saldo y los abonos salen del libro de caja del caso (ancla cita).
 */

function etiquetaEstadoPago(estado: string): string {
  const mapa: Record<string, string> = {
    pendiente: 'Pendiente',
    parcial: 'Pago parcial',
    pagado: 'Pagado',
    unknown: 'Sin información',
  };
  return mapa[estado] ?? estado;
}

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
  onCerrar: () => void;
  onRegistrado: () => void;
};

export function CobroCitaCajaSheet({ visible, citaId, cobro, onCerrar, onRegistrado }: Props) {
  const insets = useSafeAreaInsets();
  const { esMecanicoEquipo, usuario, estadoProveedor } = useAuth();
  const puedeRegistrar = !esMecanicoEquipo;
  const dueno = duenoCaja(usuario?.id, (estadoProveedor as { proveedor_id?: unknown } | null)?.proveedor_id);
  const [formulario, setFormulario] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falloAlta, setFalloAlta] = useState<FalloCaja | null>(null);
  const [intentoIncierto, setIntentoIncierto] = useState<IntentoCaja<CuerpoCobro> | null>(null);
  const [notaServidor, setNotaServidor] = useState<string | null>(null);
  const enviandoRef = useRef(false);
  const intentoRef = useRef<IntentoCaja<CuerpoCobro> | null>(null);

  useEffect(() => {
    if (!visible) {
      setFormulario(false);
      return;
    }
    const previo = leerIntentoIncierto(dueno);
    setIntentoIncierto(previo);
    intentoRef.current = previo;
    setFalloAlta(null);
    setNotaServidor(null);
    void cobro.recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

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

  const confirmar = useCallback(async (cuerpo: CuerpoCobro) => {
    if (enviandoRef.current) return;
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
      const ancla = anclaGuardada(intento.cuerpo, guardado);
      setNotaServidor(ancla.distinta
        ? `El servidor lo guardó en ${etiquetaAncla(ancla.ancla_tipo, ancla.ancla_id)}.`
        : null);
      setFalloAlta(null);
      setFormulario(false);
      haptics.exito();
      await cobro.recargar();
      onRegistrado();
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
  }, [cobro, dueno, onRegistrado]);

  if (!visible) return null;

  if (formulario || intentoIncierto) {
    return (
      <CajaAlta
        oscuro
        visible
        modo="cobro"
        enviando={enviando}
        fallo={falloAlta}
        cobroInicial={intentoIncierto?.cuerpo ?? inicial}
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

  const saldoTexto = cobro.cargando
    ? 'Consultando la caja…'
    : cobro.saldoPendiente != null
      ? formatearMontoCLP(cobro.saldoPendiente)
      : 'Sin saldo contable';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={s.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar cobro" />
        <View style={[s.hoja, { paddingBottom: Math.max(insets.bottom, 20) }]} testID="orden-minimal-cobro-sheet">
          <View style={s.asa} />
          <View style={s.cabecera}>
            <TextoMinimal peso="semi" size={20}>Cobro de la orden</TextoMinimal>
            <Pressable onPress={onCerrar} style={s.cerrar} accessibilityRole="button" accessibilityLabel="Cerrar">
              <X size={18} color={MINIMAL.tenue} strokeWidth={1.8} />
            </Pressable>
          </View>

          <View style={s.fila}>
            <TextoMinimal size={15} color={MINIMAL.tenue}>Saldo pendiente</TextoMinimal>
            <TextoMinimal peso="semi" size={18} testID="orden-minimal-cobro-saldo">{saldoTexto}</TextoMinimal>
          </View>
          {cobro.caso?.estado_pago ? (
            <View style={s.fila}>
              <TextoMinimal size={15} color={MINIMAL.tenue}>Estado de pago</TextoMinimal>
              <TextoMinimal size={15}>{etiquetaEstadoPago(cobro.caso.estado_pago)}</TextoMinimal>
            </View>
          ) : null}
          {cobro.error ? (
            <TextoMinimal size={14} color="#E58A8A">No pudimos consultar la caja de esta orden.</TextoMinimal>
          ) : null}

          <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado} style={s.subtitulo}>Abonos registrados</TextoMinimal>
          {cobro.abonos.length === 0 ? (
            <TextoMinimal size={14} color={MINIMAL.tenue}>
              {cobro.cargando ? 'Cargando…' : 'Sin abonos registrados en la caja.'}
            </TextoMinimal>
          ) : cobro.abonos.map((m) => (
            <View key={m.id} style={s.fila}>
              <TextoMinimal size={14} color={MINIMAL.secundario}>
                {[fechaAbonoLegible(m.fecha_local || m.fecha_efectiva), m.motivo?.trim()].filter(Boolean).join(' · ')}
              </TextoMinimal>
              <TextoMinimal peso="medio" size={15}>{formatearMontoCLP(m.monto_clp)}</TextoMinimal>
            </View>
          ))}

          {notaServidor ? <TextoMinimal size={13} color={MINIMAL.tenue}>{notaServidor}</TextoMinimal> : null}

          {puedeRegistrar ? (
            <Pressable
              onPress={() => { haptics.ligero(); setFormulario(true); }}
              style={({ pressed }) => [s.primario, pressed && { opacity: 0.85 }]}
              accessibilityRole="button"
              accessibilityLabel="Registrar cobro"
              testID="orden-minimal-abrir-caja"
            >
              {cobro.cargando ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : (
                <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>Registrar cobro</TextoMinimal>
              )}
            </Pressable>
          ) : (
            <TextoMinimal size={14} color={MINIMAL.tenue}>Solo el taller puede registrar cobros.</TextoMinimal>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  hoja: {
    backgroundColor: MINIMAL.tarjeta ?? '#141416',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 10,
  },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)' },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, gap: 12 },
  subtitulo: { marginTop: 6 },
  primario: {
    marginTop: 8,
    minHeight: 50,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
