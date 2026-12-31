import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Car, ChevronDown, ChevronUp, MessageCircle } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { HojaArrastrable } from '@/components/v7/HojaArrastrable';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { publicApiBase } from '@/utils/publicApiBase';

/** v7 parte 5: vista web del cliente, abierta desde el enlace público de la cotización. Sin sesión. */
type Repuesto = { id?: string; nombre?: string; cantidad?: number; precio_unitario_clp?: number };
type LineaMo = { nombre?: string; monto_clp?: number };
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
  neto?: number;
  iva?: number;
  puede_responder?: boolean;
  es_trabajo_adicional?: boolean;
  motivo_servicio_adicional?: string | null;
  taller?: { nombre?: string; telefono?: string; direccion?: string } | null;
  error?: string;
  codigo?: string;
};

const clp = (n: number | null | undefined) => '$' + Math.round(Number(n) || 0).toLocaleString('es-CL');
const patenteVisible = (p?: string) => {
  const s = (p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 6 ? s.slice(0, 4) + ' ' + s.slice(4) : s;
};

type Fase = 'cargando' | 'ok' | 'vencido' | 'invalido' | 'sin_conexion' | 'error';

export default function CotizacionPublicaV7() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const insets = useSafeAreaInsets();
  const [doc, setDoc] = useState<CotizacionPublica | null>(null);
  const [fase, setFase] = useState<Fase>('cargando');
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({ mo: true });
  const [confirmar, setConfirmar] = useState<'aceptar' | 'rechazar' | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!token) { setFase('invalido'); return; }
    setFase('cargando');
    try {
      const resp = await fetch(`${publicApiBase()}/ordenes/cotizaciones-publicas/${encodeURIComponent(token)}/`, { headers: { Accept: 'application/json' } });
      let body: CotizacionPublica & { cotizacion?: CotizacionPublica } = {};
      try { body = await resp.json(); } catch { body = {}; }
      if (resp.status === 410) { setDoc(body.cotizacion || null); setFase('vencido'); return; }
      if (resp.status === 404) { setFase('invalido'); return; }
      if (!resp.ok) { setFase('error'); return; }
      setDoc(body);
      setFase('ok');
    } catch {
      setFase(typeof navigator !== 'undefined' && navigator.onLine === false ? 'sin_conexion' : 'sin_conexion');
    }
  }, [token]);

  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const volver = () => { setConfirmar(null); void cargar(); };
    window.addEventListener('online', volver);
    return () => window.removeEventListener('online', volver);
  }, [cargar]);

  // El gesto «atrás» del navegador cierra la confirmación en vez de salir del enlace.
  useEffect(() => {
    if (typeof window === 'undefined' || !confirmar) return;
    window.history.pushState({ clienteConfirmar: true }, '');
    const atras = () => setConfirmar(null);
    window.addEventListener('popstate', atras);
    return () => window.removeEventListener('popstate', atras);
  }, [confirmar]);
  const cerrarConfirmar = () => {
    if (enviando) return;
    if (typeof window !== 'undefined' && window.history.state?.clienteConfirmar) window.history.back();
    else setConfirmar(null);
  };

  // Al terminar la respuesta se quita la entrada de historial de la confirmación, para que «atrás» vuelva a la página anterior.
  const cerrarEntradaHistorial = () => {
    if (typeof window !== 'undefined' && window.history.state?.clienteConfirmar) window.history.back();
  };

  const responder = async () => {
    if (!token || !confirmar || enviando) return;
    const accion = confirmar;
    setEnviando(true);
    setAviso(null);
    try {
      const resp = await fetch(`${publicApiBase()}/ordenes/cotizaciones-publicas/${encodeURIComponent(token)}/${accion}/`, { method: 'POST', headers: { Accept: 'application/json' } });
      let body: CotizacionPublica & { cotizacion?: CotizacionPublica; message?: string } = {};
      try { body = await resp.json(); } catch { body = {}; }
      cerrarEntradaHistorial();
      setConfirmar(null);
      if (resp.status === 410) { setFase('vencido'); return; }
      if (!resp.ok) { setAviso(body.error || 'No pudimos registrar tu respuesta. Intenta de nuevo.'); if (body.cotizacion) setDoc(body.cotizacion); return; }
      const nuevo = body.cotizacion || body;
      setDoc(nuevo);
      if (body.message) setAviso(body.message);
    } catch {
      cerrarEntradaHistorial();
      setConfirmar(null);
      setAviso('Sin conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  const estado = doc?.estado || '';
  const puedeResponder = Boolean(doc?.puede_responder && estado === 'enviada');
  const estadoTexto = estado === 'aceptada' ? 'Aprobada' : estado === 'rechazada' ? 'Rechazada' : estado === 'enviada' ? 'Por aprobar' : estado === 'expirada' ? 'Vencida' : estado === 'cancelada' ? 'Cancelada' : estado;
  const repuestos = (doc?.repuestos || []).filter((r) => r && r.nombre);
  const lineasMo = (doc?.mano_obra_lineas || []).filter((l) => l && l.nombre);
  const mano = Number(doc?.mano_obra_clp) || lineasMo.reduce((a, l) => a + (Number(l.monto_clp) || 0), 0);
  const total = Number(doc?.total_clp) || 0;
  const descuento = Number(doc?.descuento_clp) || 0;
  const taller = doc?.taller || {};
  const telTaller = (taller.telefono || '').replace(/\D/g, '');
  const nombreCliente = (doc?.cliente_nombre || '').trim().split(' ')[0];

  const bloque = (clave: string, titulo: string, monto: number, filas: { nombre: string; monto: number }[]) => (
    <View style={s.tarjeta} key={clave}>
      <Pressable onPress={() => setAbiertos((a) => ({ ...a, [clave]: !a[clave] }))} style={s.filaEntre} accessibilityRole="button" accessibilityState={{ expanded: !!abiertos[clave] }} testID={'cliente-bloque-' + clave}>
        <TextoMinimal peso="semi" size={17} style={s.flex}>{titulo}</TextoMinimal>
        <TextoMinimal peso="semi" size={17}>{clp(monto)}</TextoMinimal>
        {abiertos[clave] ? <ChevronUp size={18} color={MINIMAL.secundario} /> : <ChevronDown size={18} color={MINIMAL.secundario} />}
      </Pressable>
      {abiertos[clave] ? filas.map((f, i) => (
        <View style={s.filaEntre} key={i}>
          <TextoMinimal size={15} color={MINIMAL.secundario} style={s.flex}>{f.nombre}</TextoMinimal>
          <TextoMinimal size={15}>{clp(f.monto)}</TextoMinimal>
        </View>
      )) : null}
    </View>
  );

  const mensajeEstado = (titulo: string, texto: string, accion?: boolean) => (
    <View style={s.tarjeta} testID={'cliente-estado-' + fase}>
      <TextoMinimal peso="semi" size={22}>{titulo}</TextoMinimal>
      <TextoMinimal size={15} color={MINIMAL.secundario}>{texto}</TextoMinimal>
      {accion ? <Pressable onPress={() => { void cargar(); }} style={s.botonSec} accessibilityRole="button" testID="cliente-reintentar"><TextoMinimal peso="semi" size={15}>Reintentar</TextoMinimal></Pressable> : null}
    </View>
  );

  return (
    <View style={[s.pantalla, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <Stack.Screen options={{ headerShown: false, title: 'Cotización' }} />
      <ScrollView contentContainerStyle={s.contenido}>
        {fase === 'cargando' ? (
          <View style={s.tarjeta} testID="cliente-cargando">
            <ActivityIndicator color={MINIMAL.tinta} />
            <TextoMinimal size={15} color={MINIMAL.secundario}>Cargando tu cotización…</TextoMinimal>
          </View>
        ) : null}
        {fase === 'vencido' ? mensajeEstado('Este enlace venció', 'Pídele al taller que te envíe la cotización actualizada.') : null}
        {fase === 'invalido' ? mensajeEstado('No encontramos esta cotización', 'Revisa que el enlace esté completo o pídele uno nuevo al taller.') : null}
        {fase === 'sin_conexion' ? mensajeEstado('Sin conexión', 'Revisa tu internet y vuelve a intentarlo.', true) : null}
        {fase === 'error' ? mensajeEstado('No pudimos cargar la cotización', 'Intenta de nuevo en unos minutos.', true) : null}
        {fase === 'ok' && doc ? (
          <>
            <View style={s.filaEntre}>
              <View style={s.flex}>
                <TextoMinimal peso="semi" size={16}>{taller.nombre || 'Tu taller'}</TextoMinimal>
                {taller.direccion ? <TextoMinimal size={13} color={MINIMAL.secundario}>{taller.direccion}</TextoMinimal> : null}
              </View>
              <View style={s.pastilla} testID="cliente-estado"><TextoMinimal size={13} color={estado === 'aceptada' ? '#6FCF97' : estado === 'rechazada' ? '#E58A8A' : '#8FB8FF'}>{'● ' + estadoTexto}</TextoMinimal></View>
            </View>
            <TextoMinimal peso="semi" size={32}>{nombreCliente ? 'Hola, ' + nombreCliente : 'Hola'}</TextoMinimal>
            <TextoMinimal size={15} color={MINIMAL.secundario}>
              {estado === 'aceptada' ? 'Aprobaste esta cotización. El taller se pondrá en contacto contigo.' : estado === 'rechazada' ? 'Rechazaste esta cotización.' : `Esta es la cotización${doc.numero_publico ? ' N.º ' + doc.numero_publico : ''} para tu auto.`}
            </TextoMinimal>
            {doc.es_trabajo_adicional && doc.motivo_servicio_adicional ? <TextoMinimal size={15}>{doc.motivo_servicio_adicional}</TextoMinimal> : null}
            <View style={[s.tarjeta, s.filaEntre]}>
              <Car size={22} color={MINIMAL.secundario} />
              <View style={s.flex}>
                <TextoMinimal peso="semi" size={16}>{[doc.vehiculo_marca, doc.vehiculo_modelo, doc.vehiculo_anio].filter(Boolean).join(' ') || 'Tu auto'}</TextoMinimal>
                {doc.cliente_nombre ? <TextoMinimal size={13} color={MINIMAL.secundario}>{doc.cliente_nombre}</TextoMinimal> : null}
              </View>
              {doc.vehiculo_patente ? <View style={s.patente}><TextoMinimal peso="semi" size={13}>{patenteVisible(doc.vehiculo_patente)}</TextoMinimal></View> : null}
            </View>
            {lineasMo.length || mano > 0 ? bloque('mo', lineasMo.length === 1 ? String(lineasMo[0].nombre) : 'Mano de obra', mano, lineasMo.length > 1 ? lineasMo.map((l) => ({ nombre: String(l.nombre), monto: Number(l.monto_clp) || 0 })) : []) : null}
            {repuestos.length ? bloque('rep', 'Repuestos', repuestos.reduce((a, r) => a + (Number(r.cantidad) || 1) * (Number(r.precio_unitario_clp) || 0), 0), repuestos.map((r) => ({ nombre: (Number(r.cantidad) > 1 ? r.cantidad + ' × ' : '') + r.nombre, monto: (Number(r.cantidad) || 1) * (Number(r.precio_unitario_clp) || 0) }))) : null}
            <View style={s.tarjeta}>
              {descuento > 0 ? (
                <View style={s.filaEntre}>
                  <TextoMinimal size={15} color={MINIMAL.secundario} style={s.flex}>{doc.descuento_etiqueta || 'Descuento'}</TextoMinimal>
                  <TextoMinimal size={15}>{'−' + clp(descuento)}</TextoMinimal>
                </View>
              ) : null}
              {doc.neto != null ? (
                <View style={s.filaEntre}>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>Neto</TextoMinimal>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>{clp(doc.neto)}</TextoMinimal>
                </View>
              ) : null}
              {doc.iva != null ? (
                <View style={s.filaEntre}>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>IVA 19%</TextoMinimal>
                  <TextoMinimal size={15} color={MINIMAL.secundario}>{clp(doc.iva)}</TextoMinimal>
                </View>
              ) : null}
              <View style={s.filaEntre}>
                <View>
                  <TextoMinimal peso="semi" size={18}>Total</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>IVA incluido</TextoMinimal>
                </View>
                <TextoMinimal peso="semi" size={28} testID="cliente-total">{clp(total)}</TextoMinimal>
              </View>
            </View>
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
          <Pressable onPress={() => setConfirmar('aceptar')} style={s.botonPrincipal} accessibilityRole="button" testID="cotizacion-publica-aceptar">
            <TextoMinimal peso="semi" size={16} color={MINIMAL.fondo}>{'Aprobar ' + clp(total)}</TextoMinimal>
          </Pressable>
          <Pressable onPress={() => setConfirmar('rechazar')} style={s.botonSec} accessibilityRole="button" testID="cotizacion-publica-rechazar">
            <TextoMinimal peso="semi" size={15}>Rechazar</TextoMinimal>
          </Pressable>
        </View>
      ) : null}
      <HojaArrastrable visible={confirmar != null} onCerrar={cerrarConfirmar} testID="cliente-confirmar">
        <TextoMinimal peso="semi" size={22}>{confirmar === 'rechazar' ? '¿Rechazar la cotización?' : '¿Aprobar la cotización?'}</TextoMinimal>
        <TextoMinimal size={15} color={MINIMAL.secundario}>
          {confirmar === 'rechazar' ? 'El taller sabrá que no quieres realizar este trabajo.' : 'Confirmas que apruebas el trabajo por ' + clp(total) + ', IVA incluido.'}
        </TextoMinimal>
        <BotonEnCurso titulo={confirmar === 'rechazar' ? 'Sí, rechazar' : 'Sí, aprobar'} tituloEnCurso="Enviando…" enCurso={enviando} deshabilitado={enviando} onPress={() => { void responder(); }} testID="cliente-confirmar-si" />
        <Pressable onPress={cerrarConfirmar} style={s.botonSec} accessibilityRole="button" testID="cliente-confirmar-no">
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
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 8 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pastilla: { borderRadius: 14, backgroundColor: '#1F1F23', paddingHorizontal: 10, paddingVertical: 6 },
  patente: { borderWidth: 1, borderColor: '#3A3A40', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  enlaceWa: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  centro: { textAlign: 'center' },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8, gap: 6, width: '100%', maxWidth: 520, alignSelf: 'center' },
  botonPrincipal: { minHeight: 52, borderRadius: 26, backgroundColor: MINIMAL.tinta, alignItems: 'center', justifyContent: 'center' },
  botonSec: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
