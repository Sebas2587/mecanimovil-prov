import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, Car, Check, CreditCard, MessageCircle } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { HojaArrastrable } from '@/components/v7/HojaArrastrable';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { publicApiBase } from '@/utils/publicApiBase';

/** v7 parte 5: vista web del cliente (aprobación parcial, agenda, extras, seguimiento y pago). Sin sesión. */
type Repuesto = { id?: string; servicio_linea_id?: string | null; nombre?: string; cantidad?: number; precio_unitario_clp?: number; subtotal_clp?: number; aprobado_cliente?: boolean };
type LineaMo = { id?: string; nombre?: string; monto_clp?: number; aprobado_cliente?: boolean };
type CalculoParcial = { mano_obra_con_iva: number; repuestos_con_iva: number; descuento_con_iva: number; total_con_iva: number; neto: number; iva: number; repuestos_exentos?: number; iva_modo?: 'todo' | 'solo_mano_obra' };
type ExtraPublico = { id: number; token: string; numero_publico: string; titulo: string; motivo?: string; estado: string; puede_responder: boolean; total_clp: number; neto: number; iva: number; iva_modo?: 'todo' | 'solo_mano_obra'; repuestos_exentos?: number };
type PasoSeguimiento = { clave: string; titulo: string; completado: boolean; actual: boolean };
type DiaDisponible = { fecha: string; slots: string[] };

export type CotizacionPublica = {
  numero_publico?: string | null;
  estado?: string;
  servicio_nombre?: string;
  cliente_nombre?: string;
  vehiculo_marca?: string;
  vehiculo_modelo?: string;
  vehiculo_anio?: number | null;
  vehiculo_patente?: string;
  repuestos?: Repuesto[];
  mano_obra_lineas?: LineaMo[];
  mano_obra_clp?: number;
  costo_repuestos_clp?: number;
  descuento_clp?: number;
  descuento_etiqueta?: string | null;
  total_clp?: number | null;
  iva_modo?: 'todo' | 'solo_mano_obra';
  neto?: number;
  iva?: number;
  repuestos_exentos?: number;
  puede_responder?: boolean;
  aviso_repuestos?: string;
  aprobacion_parcial?: { aviso_repuestos?: string; parcial?: boolean; servicios_aprobados?: string[]; servicios_rechazados?: string[]; repuestos_aprobados?: string[]; repuestos_rechazados?: string[]; total_original_clp?: number; total_aprobado_clp?: number } | null;
  agenda?: { cita_id?: number | null; fecha?: string | null; hora?: string | null; duracion_minutos?: number; confirmada?: boolean; puede_agendar?: boolean } | null;
  extras?: ExtraPublico[];
  seguimiento?: { estado_codigo: string; titulo: string; descripcion: string; pasos: PasoSeguimiento[] } | null;
  pago?: { modo: string; estado: string; etiqueta: string; detalle: string } | null;
  taller?: { nombre?: string; telefono?: string; direccion?: string } | null;
  error?: string;
  codigo?: string;
};

const clp = (n: number | null | undefined) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
const patenteVisible = (p?: string) => {
  const s = (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 6 ? s.slice(0, 4) + ' ' + s.slice(4) : s;
};
const fechaBonita = (iso?: string | null) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
};
const apiPublica = (tok: string, sufijo = '') =>
  publicApiBase() + '/ordenes/cotizaciones-publicas/' + encodeURIComponent(tok) + '/' + sufijo;

type Fase = 'cargando' | 'ok' | 'vencido' | 'invalido' | 'sin_conexion' | 'error';
type Confirmacion =
  | { tipo: 'principal'; accion: 'aceptar' | 'rechazar' }
  | { tipo: 'extra'; extra: ExtraPublico; accion: 'aceptar' | 'rechazar' };

export default function CotizacionPublicaV7() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const insets = useSafeAreaInsets();
  const { width: ancho } = useWindowDimensions();
  const [doc, setDoc] = useState<CotizacionPublica | null>(null);
  const [fase, setFase] = useState<Fase>('cargando');
  const [confirmar, setConfirmar] = useState<Confirmacion | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const [selMo, setSelMo] = useState<string[]>([]);
  const [selRep, setSelRep] = useState<string[]>([]);
  const [calcParcial, setCalcParcial] = useState<CalculoParcial | null>(null);
  const [recalculando, setRecalculando] = useState(false);
  const secuenciaCalculo = useRef(0);

  const [hojaAgenda, setHojaAgenda] = useState(false);
  const [diasDisp, setDiasDisp] = useState<DiaDisponible[]>([]);
  const [cargandoDisp, setCargandoDisp] = useState(false);
  const [fechaSel, setFechaSel] = useState<string | null>(null);
  const [horaSel, setHoraSel] = useState<string | null>(null);
  const [errorAgenda, setErrorAgenda] = useState<string | null>(null);
  const [agendando, setAgendando] = useState(false);

  const inicializarSeleccion = useCallback((body: CotizacionPublica) => {
    secuenciaCalculo.current += 1;
    setRecalculando(false);
    const moIds = (body.mano_obra_lineas || []).map((l, i) => l.id || 'mo-' + i);
    const repIds = (body.repuestos || []).map((r, i) => r.id || 'rep-' + i);
    setSelMo(moIds);
    setSelRep(repIds);
    setCalcParcial(null);
  }, []);

  const cargar = useCallback(async () => {
    if (!token) { setFase('invalido'); return; }
    setFase('cargando');
    try {
      const resp = await fetch(apiPublica(token), { headers: { Accept: 'application/json' } });
      let body: CotizacionPublica & { cotizacion?: CotizacionPublica } = {};
      try { body = await resp.json(); } catch { body = {}; }
      if (resp.status === 410) { setDoc(body.cotizacion || null); setFase('vencido'); return; }
      if (resp.status === 404) { setFase('invalido'); return; }
      if (!resp.ok) { setFase('error'); return; }
      setDoc(body);
      inicializarSeleccion(body);
      setFase('ok');
    } catch {
      setFase('sin_conexion');
    }
  }, [token, inicializarSeleccion]);

  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const volver = () => { setConfirmar(null); setHojaAgenda(false); void cargar(); };
    window.addEventListener('online', volver);
    return () => window.removeEventListener('online', volver);
  }, [cargar]);

  const hayHoja = confirmar != null || hojaAgenda;
  useEffect(() => {
    if (typeof window === 'undefined' || !hayHoja) return;
    window.history.pushState({ clienteHoja: true }, '');
    const atras = () => { setConfirmar(null); setHojaAgenda(false); };
    window.addEventListener('popstate', atras);
    return () => window.removeEventListener('popstate', atras);
  }, [hayHoja]);

  const cerrarEntradaHistorial = () => {
    if (typeof window !== 'undefined' && window.history.state?.clienteHoja) window.history.back();
  };
  const cerrarConfirmar = () => {
    if (enviando) return;
    if (typeof window !== 'undefined' && window.history.state?.clienteHoja) window.history.back();
    else setConfirmar(null);
  };
  const cerrarAgenda = () => {
    if (agendando) return;
    if (typeof window !== 'undefined' && window.history.state?.clienteHoja) window.history.back();
    else setHojaAgenda(false);
  };

  const estado = doc?.estado || 'enviada';
  const puedeResponder = Boolean(doc?.puede_responder && estado === 'enviada');
  const lineasMo = useMemo(() => (doc?.mano_obra_lineas || []).map((l, i) => ({ ...l, id: l.id || 'mo-' + i })), [doc]);
  const reps = useMemo(() => (doc?.repuestos || []).map((r, i) => ({ ...r, id: r.id || 'rep-' + i })), [doc]);
  const totalItems = lineasMo.length + reps.length;
  const permiteParcial = puedeResponder && totalItems > 1;
  const esParcial = permiteParcial && (selMo.length < lineasMo.length || selRep.length < reps.length);
  const seleccionVacia = permiteParcial && selMo.length === 0 && selRep.length === 0;

  const recalcular = useCallback(async (moIds: string[], repIds: string[]) => {
    const secuencia = ++secuenciaCalculo.current;
    if (!token || (!moIds.length && !repIds.length)) {
      setCalcParcial(null);
      setRecalculando(false);
      return;
    }
    setRecalculando(true);
    try {
      const resp = await fetch(apiPublica(token, 'calcular/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ servicios_ids: moIds, repuestos_ids: repIds }),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (secuencia !== secuenciaCalculo.current) return;
        if (data?.calculo) setCalcParcial(data.calculo);
        if (Array.isArray(data?.repuestos_quitados) && data.repuestos_quitados.length && Array.isArray(data.repuestos_ids)) {
          setSelRep(data.repuestos_ids.map((x: unknown) => String(x)));
          setAviso(data.aviso_repuestos || 'Se quitaron repuestos de servicios no aprobados.');
        }
      }
    } catch { /* mantiene último cálculo */ }
    finally { if (secuencia === secuenciaCalculo.current) setRecalculando(false); }
  }, [token]);

  const servicioDe = (r: Repuesto): string | null =>
    r.servicio_linea_id && lineasMo.some((l) => l.id === r.servicio_linea_id) ? r.servicio_linea_id : null;
  const repsIndependientes = reps.filter((r) => !servicioDe(r));
  const valorRep = (r: Repuesto) => Math.round(Number(r.subtotal_clp ?? (r.cantidad || 1) * (r.precio_unitario_clp || 0)) || 0);

  const toggleMo = (id: string) => {
    if (!permiteParcial || enviando) return;
    const quitar = selMo.includes(id);
    const next = quitar ? selMo.filter((x) => x !== id) : [...selMo, id];
    const asociados = reps.filter((r) => servicioDe(r) === id).map((r) => r.id);
    const resto = selRep.filter((x) => !asociados.includes(x));
    const nextRep = quitar ? resto : [...resto, ...asociados];
    setSelMo(next);
    setSelRep(nextRep);
    setAviso(null);
    void recalcular(next, nextRep);
  };
  const toggleRep = (id: string) => {
    if (!permiteParcial || enviando) return;
    const r = reps.find((x) => x.id === id);
    if (!r || servicioDe(r)) return;
    const next = selRep.includes(id) ? selRep.filter((x) => x !== id) : [...selRep, id];
    setSelRep(next);
    setAviso(null);
    void recalcular(selMo, next);
  };

  const responder = async () => {
    if (!token || !confirmar || enviando) return;
    setEnviando(true);
    setAviso(null);
    const targetToken = confirmar.tipo === 'extra' ? confirmar.extra.token : token;
    const accion = confirmar.accion;
    const payload = confirmar.tipo === 'principal' && accion === 'aceptar' && esParcial
      ? JSON.stringify({ servicios_ids: selMo, repuestos_ids: selRep })
      : undefined;
    try {
      const resp = await fetch(apiPublica(targetToken, accion + '/'), {
        method: 'POST',
        headers: { Accept: 'application/json', ...(payload ? { 'Content-Type': 'application/json' } : {}) },
        ...(payload ? { body: payload } : {}),
      });
      let body: CotizacionPublica & { cotizacion?: CotizacionPublica; message?: string } = {};
      try { body = await resp.json(); } catch { body = {}; }
      cerrarEntradaHistorial();
      setConfirmar(null);
      if (resp.status === 410 && confirmar.tipo === 'principal') { setFase('vencido'); return; }
      if (!resp.ok) { setAviso(body.error || 'No pudimos registrar tu respuesta. Intenta de nuevo.'); if (confirmar.tipo === 'principal' && body.cotizacion) setDoc(body.cotizacion); return; }
      if (confirmar.tipo === 'extra') {
        await cargar();
      } else {
        const nuevo = body.cotizacion || body;
        setDoc(nuevo);
        inicializarSeleccion(nuevo);
        if (body.aviso_repuestos || body.message) setAviso(body.aviso_repuestos || body.message || null);
      }
    } catch {
      cerrarEntradaHistorial();
      setConfirmar(null);
      setAviso('Sin conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const abrirAgenda = async () => {
    if (!token) return;
    setErrorAgenda(null);
    setHojaAgenda(true);
    setCargandoDisp(true);
    try {
      const resp = await fetch(apiPublica(token, 'disponibilidad/'), { headers: { Accept: 'application/json' } });
      const data = resp.ok ? await resp.json() : { dias: [] };
      const dias: DiaDisponible[] = Array.isArray(data?.dias) ? data.dias : [];
      setDiasDisp(dias);
      setFechaSel(dias[0]?.fecha ?? null);
      setHoraSel(dias[0]?.slots?.[0] ?? null);
    } catch {
      setErrorAgenda('Sin conexión. No pudimos cargar los horarios del taller.');
    } finally {
      setCargandoDisp(false);
    }
  };

  const confirmarAgenda = async () => {
    if (!token || !fechaSel || !horaSel || agendando) return;
    setAgendando(true);
    setErrorAgenda(null);
    try {
      const resp = await fetch(apiPublica(token, 'agendar/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ fecha: fechaSel, hora: horaSel }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setErrorAgenda(body.error || 'Ese horario ya no está disponible. Elige otro.');
        return;
      }
      cerrarEntradaHistorial();
      setHojaAgenda(false);
      setDoc(body);
    } catch {
      setErrorAgenda('Sin conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setAgendando(false);
    }
  };

  const total = calcParcial ? calcParcial.total_con_iva : Math.round(Number(doc?.total_clp) || 0);
  const ivaModo = calcParcial?.iva_modo ?? doc?.iva_modo ?? 'todo';
  const soloMo = ivaModo === 'solo_mano_obra';
  const neto = calcParcial ? calcParcial.neto : (typeof doc?.neto === 'number' ? doc.neto : Math.round(total / 1.19));
  const iva = calcParcial ? calcParcial.iva : (typeof doc?.iva === 'number' ? doc.iva : total - neto);
  const repExentos = calcParcial?.repuestos_exentos ?? doc?.repuestos_exentos ?? 0;
  const descuento = calcParcial ? calcParcial.descuento_con_iva : Math.round(Number(doc?.descuento_clp) || 0);
  const telTaller = (doc?.taller?.telefono || '').replace(/D/g, '');
  const nombre = (doc?.cliente_nombre || '').split(' ')[0] || 'cliente';
  const auto = [doc?.vehiculo_marca, doc?.vehiculo_modelo, doc?.vehiculo_anio].filter(Boolean).join(' ');
  const pill = estado === 'aceptada' ? { t: 'Aprobada', c: '#4CD97B' } : estado === 'rechazada' ? { t: 'Rechazada', c: '#E58A8A' } : { t: 'Por aprobar', c: '#7AB3FF' };
  const slotsDia = diasDisp.find((d) => d.fecha === fechaSel)?.slots || [];

  const estadoMensaje = (titulo: string, detalle: string, reintentar = false) => (
    <View style={s.tarjeta} testID={'cliente-estado-' + fase}>
      <TextoMinimal peso="semi" size={22}>{titulo}</TextoMinimal>
      <TextoMinimal size={15} color={MINIMAL.secundario}>{detalle}</TextoMinimal>
      {reintentar ? (
        <Pressable onPress={() => { void cargar(); }} style={s.botonPrincipal} accessibilityRole="button" testID="cliente-reintentar">
          <TextoMinimal peso="semi" size={16} color={MINIMAL.fondo}>Reintentar</TextoMinimal>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View style={[s.pantalla, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={s.contenido}>
        {fase === 'cargando' ? (
          <View style={[s.tarjeta, s.centro]} testID="cliente-cargando">
            <ActivityIndicator color={MINIMAL.tinta} />
            <TextoMinimal size={15} color={MINIMAL.secundario}>Cargando tu cotización…</TextoMinimal>
          </View>
        ) : fase === 'vencido' ? estadoMensaje('Este enlace venció', 'La cotización ya no está vigente. Escríbele al taller si necesitas una nueva.') : fase === 'invalido' ? estadoMensaje('No encontramos esta cotización', 'Revisa que el enlace esté completo o pídele uno nuevo al taller.') : fase === 'sin_conexion' ? estadoMensaje('Sin conexión', 'Revisa tu internet para ver tu cotización.', true) : fase === 'error' ? estadoMensaje('No pudimos cargar la cotización', 'Intenta de nuevo en unos segundos.', true) : doc ? (
          <>
            <View style={s.filaEntre}>
              <View style={s.flex}>
                <TextoMinimal peso="semi" size={17}>{doc.taller?.nombre || 'Taller MecaniMovil'}</TextoMinimal>
                {doc.taller?.direccion ? <TextoMinimal size={13} color={MINIMAL.secundario}>{doc.taller.direccion}</TextoMinimal> : null}
              </View>
              <View style={s.pastilla}><TextoMinimal size={13} color={pill.c}>{'● ' + pill.t}</TextoMinimal></View>
            </View>

            <TextoMinimal peso="semi" size={32}>{'Hola, ' + nombre}</TextoMinimal>
            <TextoMinimal size={15} color={MINIMAL.secundario}>
              {doc.seguimiento?.descripcion || (estado === 'aceptada' ? 'Aprobaste esta cotización. El taller se pondrá en contacto contigo.' : estado === 'rechazada' ? 'Rechazaste esta cotización.' : 'Esta es la cotización' + (doc.numero_publico ? ' N.º ' + doc.numero_publico : '') + ' para tu auto.')}
            </TextoMinimal>

            {auto || doc.vehiculo_patente ? (
              <View style={[s.tarjeta, s.filaEntre]}>
                <Car size={20} color={MINIMAL.secundario} />
                <View style={s.flex}>
                  <TextoMinimal peso="semi" size={16}>{auto || 'Tu vehículo'}</TextoMinimal>
                  {doc.cliente_nombre ? <TextoMinimal size={13} color={MINIMAL.secundario}>{doc.cliente_nombre}</TextoMinimal> : null}
                </View>
                {doc.vehiculo_patente ? <View style={s.patente}><TextoMinimal peso="semi" size={13}>{patenteVisible(doc.vehiculo_patente)}</TextoMinimal></View> : null}
              </View>
            ) : null}

            {doc.seguimiento && doc.seguimiento.pasos?.length > 0 && estado === 'aceptada' ? (
              <View style={s.tarjeta} testID="cliente-seguimiento">
                <TextoMinimal peso="semi" size={16}>{doc.seguimiento.titulo}</TextoMinimal>
                {doc.seguimiento.pasos.map((p) => (
                  <View key={p.clave} style={s.filaPaso}>
                    <View style={[s.punto, p.completado ? s.puntoOk : p.actual ? s.puntoActual : null]}>
                      {p.completado ? <Check size={12} color={MINIMAL.fondo} /> : null}
                    </View>
                    <TextoMinimal size={14} peso={p.actual ? 'semi' : 'regular'} color={p.completado || p.actual ? MINIMAL.tinta : MINIMAL.secundario} style={s.flex}>{p.titulo}</TextoMinimal>
                  </View>
                ))}
              </View>
            ) : null}

            {estado === 'aceptada' && doc.agenda ? (
              <View style={s.tarjeta} testID="cliente-agenda-card">
                <View style={s.filaEntre}>
                  <View style={s.filaPaso}>
                    <Calendar size={18} color={MINIMAL.tinta} />
                    <TextoMinimal peso="semi" size={16}>{doc.agenda.confirmada ? 'Cita agendada' : 'Agenda tu visita'}</TextoMinimal>
                  </View>
                  {doc.agenda.confirmada && doc.agenda.fecha ? (
                    <TextoMinimal peso="semi" size={14} color="#4CD97B">{fechaBonita(doc.agenda.fecha) + ' · ' + (doc.agenda.hora || '')}</TextoMinimal>
                  ) : null}
                </View>
                {!doc.agenda.confirmada ? (
                  <TextoMinimal size={14} color={MINIMAL.secundario}>Elige un día y hora disponible en el taller.</TextoMinimal>
                ) : null}
                {doc.agenda.puede_agendar ? (
                  <Pressable onPress={() => { void abrirAgenda(); }} style={doc.agenda.confirmada ? s.botonSecBorde : s.botonPrincipal} accessibilityRole="button" testID="cliente-abrir-agenda">
                    <TextoMinimal peso="semi" size={15} color={doc.agenda.confirmada ? MINIMAL.tinta : MINIMAL.fondo}>{doc.agenda.confirmada ? 'Cambiar horario' : 'Elegir horario'}</TextoMinimal>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {permiteParcial ? (
              <TextoMinimal size={13} color={MINIMAL.secundario}>Elige los servicios que quieres aprobar. Cada servicio incluye los repuestos que aparecen debajo.</TextoMinimal>
            ) : null}

            {lineasMo.map((l) => {
              const asociados = reps.filter((r) => servicioDe(r) === l.id);
              const marcado = estado === 'aceptada' ? l.aprobado_cliente !== false : (!permiteParcial || selMo.includes(l.id));
              const noAprobado = estado === 'aceptada' && l.aprobado_cliente === false;
              const sumaRep = asociados.reduce((acc, r) => {
                const incluir = !marcado || (estado === 'aceptada' ? r.aprobado_cliente !== false : (!permiteParcial || selRep.includes(r.id)));
                return acc + (incluir ? valorRep(r) : 0);
              }, 0);
              const subtotal = Math.round(Number(l.monto_clp) || 0) + sumaRep;
              return (
                <View key={l.id} style={[s.tarjeta, s.tarjetaServicio, permiteParcial && marcado ? s.tarjetaSeleccionada : null]} testID={'cliente-servicio-' + l.id}>
                  <Pressable onPress={() => toggleMo(l.id)} disabled={!permiteParcial} style={[s.filaEntre, s.cabeceraServicio]} accessibilityRole={permiteParcial ? 'checkbox' : 'text'} accessibilityLabel={l.nombre || 'Mano de obra'} accessibilityState={permiteParcial ? { checked: marcado } : undefined} testID={'cliente-mo-' + l.id}>
                    {permiteParcial ? <View style={[s.check, marcado && s.checkActivo]}>{marcado ? <Check size={13} color={MINIMAL.fondo} /> : null}</View> : null}
                    <TextoMinimal peso="semi" size={16} color={marcado ? MINIMAL.tinta : MINIMAL.secundario} style={s.flex}>{(l.nombre || 'Mano de obra') + (noAprobado ? ' (no aprobado)' : '')}</TextoMinimal>
                    <TextoMinimal peso="semi" size={16} color={marcado ? MINIMAL.tinta : MINIMAL.secundario}>{clp(subtotal)}</TextoMinimal>
                  </Pressable>
                  <View style={[s.detalleServicio, !permiteParcial && s.detalleSinCheck]}>
                    <View style={s.filaEntre}>
                      <TextoMinimal size={14} color={marcado ? MINIMAL.secundario : '#777780'} style={s.flex}>Mano de obra</TextoMinimal>
                      <TextoMinimal size={14} color={marcado ? MINIMAL.secundario : '#777780'}>{clp(l.monto_clp)}</TextoMinimal>
                    </View>
                    {asociados.map((r) => {
                      const repNoAprobado = estado === 'aceptada' && r.aprobado_cliente === false;
                      const incluido = marcado && !repNoAprobado && (estado === 'aceptada' || !permiteParcial || selRep.includes(r.id));
                      return (
                        <View key={r.id} style={s.filaEntre} testID={'cliente-rep-' + r.id}>
                          <TextoMinimal size={14} color={incluido ? MINIMAL.secundario : '#777780'} style={[s.flex, !incluido && permiteParcial ? s.tachado : null]}>{(r.nombre || 'Repuesto') + ((r.cantidad || 1) > 1 ? ' ×' + r.cantidad : '') + (repNoAprobado ? ' (no aprobado)' : '')}</TextoMinimal>
                          <TextoMinimal size={14} color={incluido ? MINIMAL.secundario : '#777780'} style={!incluido && permiteParcial ? s.tachado : null}>{clp(valorRep(r))}</TextoMinimal>
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })}

            {repsIndependientes.length > 0 ? (
              <View style={s.tarjeta} testID="cliente-bloque-rep">
                <View style={s.filaEntre}>
                  <TextoMinimal peso="semi" size={17} style={s.flex}>{lineasMo.length > 0 ? 'Otros repuestos' : 'Repuestos'}</TextoMinimal>
                  <TextoMinimal peso="semi" size={17}>{clp(repsIndependientes.reduce((acc, r) => {
                    const incluir = estado === 'aceptada' ? r.aprobado_cliente !== false : (!permiteParcial || selRep.includes(r.id));
                    return acc + (incluir ? valorRep(r) : 0);
                  }, 0))}</TextoMinimal>
                </View>
                {repsIndependientes.map((r) => {
                  const marcado = !permiteParcial || selRep.includes(r.id);
                  const noAprobado = estado === 'aceptada' && r.aprobado_cliente === false;
                  return (
                    <Pressable key={r.id} onPress={() => toggleRep(r.id)} disabled={!permiteParcial} style={[s.filaEntre, s.cabeceraServicio]} accessibilityRole={permiteParcial ? 'checkbox' : 'text'} accessibilityState={permiteParcial ? { checked: marcado } : undefined} testID={'cliente-rep-' + r.id}>
                      {permiteParcial ? <View style={[s.check, marcado && s.checkActivo]}>{marcado ? <Check size={13} color={MINIMAL.fondo} /> : null}</View> : null}
                      <TextoMinimal size={15} color={marcado && !noAprobado ? MINIMAL.secundario : '#63636A'} style={s.flex}>{(r.nombre || 'Repuesto') + ((r.cantidad || 1) > 1 ? ' ×' + r.cantidad : '') + (noAprobado ? ' (no aprobado)' : '')}</TextoMinimal>
                      <TextoMinimal size={15} color={marcado && !noAprobado ? MINIMAL.tinta : '#63636A'}>{clp(valorRep(r))}</TextoMinimal>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {permiteParcial ? (
              <TextoMinimal size={13} color={MINIMAL.secundario}>Los servicios que no apruebes no se realizarán.</TextoMinimal>
            ) : null}

            {doc.extras && doc.extras.length > 0 ? (
              <View style={s.tarjeta} testID="cliente-extras">
                <TextoMinimal peso="semi" size={17}>Trabajos adicionales</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario}>Solo ves los trabajos extra que el taller te envió para aprobar.</TextoMinimal>
                {doc.extras.map((ex) => (
                  <View key={ex.id} style={s.extraItem} testID={'cliente-extra-' + ex.id}>
                    <View style={s.filaEntre}>
                      <TextoMinimal peso="semi" size={15} style={s.flex}>{ex.titulo}</TextoMinimal>
                      <TextoMinimal peso="semi" size={15}>{clp(ex.total_clp)}</TextoMinimal>
                    </View>
                    {ex.motivo ? <TextoMinimal size={13} color={MINIMAL.secundario}>{ex.motivo}</TextoMinimal> : null}
                    {ex.puede_responder ? (
                      <View style={s.filaBotones}>
                        <Pressable onPress={() => setConfirmar({ tipo: 'extra', extra: ex, accion: 'aceptar' })} style={[s.botonChico, s.botonChicoPri]} accessibilityRole="button" testID={'cliente-extra-aprobar-' + ex.id}>
                          <TextoMinimal peso="semi" size={14} color={MINIMAL.fondo}>Aprobar</TextoMinimal>
                        </Pressable>
                        <Pressable onPress={() => setConfirmar({ tipo: 'extra', extra: ex, accion: 'rechazar' })} style={s.botonChico} accessibilityRole="button" testID={'cliente-extra-rechazar-' + ex.id}>
                          <TextoMinimal peso="semi" size={14}>Rechazar</TextoMinimal>
                        </Pressable>
                      </View>
                    ) : (
                      <TextoMinimal size={13} color={ex.estado === 'aceptada' ? '#4CD97B' : '#E58A8A'}>{ex.estado === 'aceptada' ? '● Extra aprobado' : '● Extra rechazado'}</TextoMinimal>
                    )}
                  </View>
                ))}
              </View>
            ) : null}

            <View style={s.tarjeta}>
              {descuento > 0 ? (
                <View style={s.filaEntre}>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>{doc.descuento_etiqueta || 'Descuento'}</TextoMinimal>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>{'−' + clp(descuento)}</TextoMinimal>
                </View>
              ) : null}
              <View style={s.filaEntre}>
                <TextoMinimal size={15} color={MINIMAL.secundario}>{soloMo ? 'Neto mano de obra' : 'Neto'}</TextoMinimal>
                <TextoMinimal size={15} color={MINIMAL.secundario}>{clp(neto)}</TextoMinimal>
              </View>
              <View style={s.filaEntre}>
                <TextoMinimal size={15} color={MINIMAL.secundario}>{soloMo ? 'IVA 19% sobre mano de obra' : 'IVA 19%'}</TextoMinimal>
                <TextoMinimal size={15} color={MINIMAL.secundario}>{clp(iva)}</TextoMinimal>
              </View>
              {soloMo && repExentos > 0 ? (
                <View style={s.filaEntre}>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>Repuestos (sin IVA)</TextoMinimal>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>{clp(repExentos)}</TextoMinimal>
                </View>
              ) : null}
              <View style={s.filaEntre}>
                <View style={s.flex}>
                  <TextoMinimal peso="semi" size={18}>{esParcial ? 'Total seleccionado' : 'Total'}</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>{soloMo ? 'IVA 19% solo en mano de obra' : 'IVA incluido'}</TextoMinimal>
                </View>
                <TextoMinimal peso="semi" size={ancho < 360 ? 22 : 28} testID="cliente-total">{recalculando ? '…' : clp(total)}</TextoMinimal>
              </View>
            </View>

            {doc.pago ? (
              <View style={s.tarjeta} testID="cliente-pago">
                <View style={s.filaPaso}>
                  <CreditCard size={17} color={MINIMAL.secundario} />
                  <TextoMinimal peso="semi" size={15}>{doc.pago.etiqueta}</TextoMinimal>
                </View>
                <TextoMinimal size={13} color={MINIMAL.secundario}>{doc.pago.detalle}</TextoMinimal>
              </View>
            ) : null}

            {aviso ? <TextoMinimal size={14} color="#E2B93B" testID="cliente-aviso">{aviso}</TextoMinimal> : null}
            {telTaller ? (
              <Pressable onPress={() => { void Linking.openURL('https://wa.me/' + (telTaller.length === 9 ? '56' + telTaller : telTaller)); }} style={s.enlaceWa} accessibilityRole="link" testID="cliente-whatsapp">
                <MessageCircle size={16} color={MINIMAL.tinta} />
                <TextoMinimal peso="semi" size={15}>Escribir al taller por WhatsApp</TextoMinimal>
              </Pressable>
            ) : null}
            {puedeResponder ? <TextoMinimal size={12} color={MINIMAL.secundario} style={s.centro}>Quien tenga este enlace puede aceptar o rechazar la cotización.</TextoMinimal> : null}
          </>
        ) : null}
      </ScrollView>

      {fase === 'ok' && puedeResponder ? (
        <View style={s.pie}>
          <Pressable
            onPress={() => { if (!seleccionVacia) setConfirmar({ tipo: 'principal', accion: 'aceptar' }); }}
            disabled={seleccionVacia || recalculando}
            style={[s.botonPrincipal, (seleccionVacia || recalculando) && s.botonDeshab]}
            accessibilityRole="button"
            testID="cotizacion-publica-aceptar"
          >
            <TextoMinimal peso="semi" size={17} color={MINIMAL.fondo}>
              {seleccionVacia ? 'Selecciona al menos un ítem' : (esParcial ? 'Aprobar selección ' : 'Aprobar ') + clp(total)}
            </TextoMinimal>
          </Pressable>
          <Pressable onPress={() => setConfirmar({ tipo: 'principal', accion: 'rechazar' })} style={s.botonSec} accessibilityRole="button" testID="cotizacion-publica-rechazar">
            <TextoMinimal peso="semi" size={15}>Rechazar</TextoMinimal>
          </Pressable>
        </View>
      ) : null}

      <HojaArrastrable visible={confirmar != null} onCerrar={cerrarConfirmar} testID="cliente-confirmar">
        <TextoMinimal peso="semi" size={22}>
          {confirmar?.accion === 'rechazar'
            ? (confirmar.tipo === 'extra' ? '¿Rechazar este extra?' : '¿Rechazar la cotización?')
            : (confirmar?.tipo === 'extra' ? '¿Aprobar este trabajo adicional?' : esParcial ? '¿Aprobar tu selección?' : '¿Aprobar la cotización?')}
        </TextoMinimal>
        <TextoMinimal size={15} color={MINIMAL.secundario}>
          {confirmar?.accion === 'rechazar'
            ? 'El taller sabrá que no quieres realizar este trabajo.'
            : confirmar?.tipo === 'extra'
              ? 'Confirmas «' + confirmar.extra.titulo + '» por ' + clp(confirmar.extra.total_clp) + '.'
              : 'Confirmas que apruebas el trabajo por ' + clp(total) + (soloMo ? ', con IVA 19% sobre mano de obra.' : ', IVA incluido.')}
        </TextoMinimal>
        <BotonEnCurso titulo={confirmar?.accion === 'rechazar' ? 'Sí, rechazar' : 'Sí, aprobar'} tituloEnCurso="Enviando…" enCurso={enviando} deshabilitado={enviando} onPress={() => { void responder(); }} testID="cliente-confirmar-si" />
        <Pressable onPress={cerrarConfirmar} style={s.botonSec} accessibilityRole="button" testID="cliente-confirmar-no">
          <TextoMinimal peso="semi" size={15}>Volver</TextoMinimal>
        </Pressable>
      </HojaArrastrable>

      <HojaArrastrable visible={hojaAgenda} onCerrar={cerrarAgenda} testID="cliente-hoja-agenda">
        <TextoMinimal peso="semi" size={22}>Elige tu horario</TextoMinimal>
        {cargandoDisp ? (
          <View style={s.centro}><ActivityIndicator color={MINIMAL.tinta} /></View>
        ) : diasDisp.length === 0 ? (
          <TextoMinimal size={15} color={MINIMAL.secundario}>El taller no tiene horarios disponibles en los próximos días. Escríbele por WhatsApp para coordinar.</TextoMinimal>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsFila}>
              {diasDisp.map((d) => {
                const act = d.fecha === fechaSel;
                return (
                  <Pressable key={d.fecha} onPress={() => { setFechaSel(d.fecha); setHoraSel(d.slots[0] ?? null); setErrorAgenda(null); }} style={[s.chip, act && s.chipActivo]} accessibilityRole="button" testID={'cliente-dia-' + d.fecha}>
                    <TextoMinimal peso="semi" size={13} color={act ? MINIMAL.fondo : MINIMAL.tinta}>{fechaBonita(d.fecha)}</TextoMinimal>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={s.slotsWrap}>
              {slotsDia.map((h) => {
                const act = h === horaSel;
                return (
                  <Pressable key={h} onPress={() => { setHoraSel(h); setErrorAgenda(null); }} style={[s.slot, act && s.chipActivo]} accessibilityRole="button" testID={'cliente-hora-' + h}>
                    <TextoMinimal peso="semi" size={14} color={act ? MINIMAL.fondo : MINIMAL.tinta}>{h}</TextoMinimal>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
        {errorAgenda ? <TextoMinimal size={14} color="#E58A8A" testID="cliente-error-agenda">{errorAgenda}</TextoMinimal> : null}
        <BotonEnCurso titulo="Confirmar horario" tituloEnCurso="Agendando…" enCurso={agendando} deshabilitado={agendando || !fechaSel || !horaSel} onPress={() => { void confirmarAgenda(); }} testID="cliente-confirmar-agenda" />
        <Pressable onPress={cerrarAgenda} style={s.botonSec} accessibilityRole="button" testID="cliente-cerrar-agenda">
          <TextoMinimal peso="semi" size={15}>Volver</TextoMinimal>
        </Pressable>
      </HojaArrastrable>
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  contenido: { padding: 20, gap: 14, paddingBottom: 24, width: '100%', maxWidth: 520, alignSelf: 'center' },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 10 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tarjetaServicio: { borderWidth: 1, borderColor: '#2E2E33' },
  tarjetaSeleccionada: { borderColor: '#777780' },
  cabeceraServicio: { minHeight: 32 },
  detalleServicio: { paddingLeft: 32, gap: 8 },
  detalleSinCheck: { paddingLeft: 0 },
  tachado: { textDecorationLine: 'line-through' },
  filaPaso: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  filaBotones: { flexDirection: 'row', gap: 8, marginTop: 4 },
  pastilla: { borderRadius: 14, backgroundColor: '#1F1F23', paddingHorizontal: 10, paddingVertical: 6 },
  patente: { borderWidth: 1, borderColor: '#3A3A40', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  punto: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: '#3A3A40', alignItems: 'center', justifyContent: 'center' },
  puntoOk: { backgroundColor: '#4CD97B', borderColor: '#4CD97B' },
  puntoActual: { borderColor: MINIMAL.tinta, borderWidth: 2 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: '#5A5A62', alignItems: 'center', justifyContent: 'center' },
  checkActivo: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
  extraItem: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2E2E33', paddingTop: 10, gap: 6 },
  botonChico: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: '#3A3A40', alignItems: 'center', justifyContent: 'center' },
  botonChicoPri: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
  enlaceWa: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  centro: { textAlign: 'center', alignItems: 'center' },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8, gap: 6, width: '100%', maxWidth: 520, alignSelf: 'center' },
  botonPrincipal: { minHeight: 52, borderRadius: 26, backgroundColor: MINIMAL.tinta, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  botonDeshab: { opacity: 0.45 },
  botonSec: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  botonSecBorde: { minHeight: 44, borderRadius: 22, borderWidth: 1, borderColor: '#3A3A40', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  chipsFila: { gap: 8, paddingVertical: 4 },
  chip: { minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' },
  chipActivo: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
  slotsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { minWidth: 74, minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: '#3A3A40', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
});
