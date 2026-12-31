import { useEnvioConDeshacer } from '@/components/estados/useEnvioConDeshacer';
import { CampanaNotificacionesV7 } from '@/components/v7/CampanaNotificacionesV7';
import React, { useCallback, useMemo, useState, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Bell, ChevronDown, ChevronRight, MessageCircle } from 'lucide-react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { BotonIconoMinimal, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_ESTADO } from '@/components/minimal/tokens';
import { useAuth } from '@/context/AuthContext';
import { useAlerts } from '@/context/AlertsContext';
import { useChats } from '@/context/ChatsContext';
import { useVerMontos } from '@/hooks/useVerMontos';
import { usePipelineComercialQuery } from '@/hooks/usePipelineComercialQuery';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import { useEquipoTallerQuery } from '@/hooks/useEquipoTallerQuery';
import { useAgenteBorradoresPendientesQuery } from '@/hooks/useAgenteIaQueries';
import { useChatInboxQuery } from '@/hooks/useChatInboxQuery';
import {
  resumenDecision,
  tituloDecision,
  useHomeDecisionesQuery,
  type Decision,
} from '@/components/home/HomeDecisionesMarketplace';
import { obtenerNombreSeguro } from '@/services/ordenesProveedor';
import type { CitaAgendaPersonal } from '@/services/agendaProveedorService';
import { navegarAtencionHoy } from '@/utils/navegarCasoPipeline';
import { abrirWhatsAppCotizacion, mensajeSeguimientoCotizacion } from '@/utils/compartirCotizacionCliente';
import { CLIPBOARD_MENSAJE_COPIADO } from '@/utils/entregaCotizacionCopy';
import { showAlert } from '@/utils/platformAlert';
import {
  agendaDeHoy,
  construirItemsHoy,
  type AccionItem,
  type ItemHoy,
  type PedidoHoy,
} from '@/components/home/hoy21/modelo';
import { haptics } from '@/utils/haptics';
import { parseFechaLocal, startOfDay } from '@/utils/fechaLocal';

/**
 * Lo accionable que mostraba HomeAttentionFeed en Hoy, en versión compacta y oscura:
 * fila desplegable «Requieren tu atención» (cotizaciones por revisar, aceptadas por
 * agendar, seguimientos, pedidos del marketplace y casos del pipeline) y las
 * próximas citas del día. Además mantiene visibles Mensajes y Notificaciones.
 */

function pedidoDeDecision(decision: Decision): PedidoHoy {
  const esOrden = decision.kind === 'orden';
  return {
    id: esOrden ? `aceptar-orden-${decision.orden.id}` : `aceptar-oferta-${decision.oferta.id}`,
    titulo: tituloDecision(decision),
    cliente: esOrden
      ? obtenerNombreSeguro(decision.orden.cliente_detail)
      : decision.oferta.solicitud_detail?.cliente_nombre?.trim() || '',
    resumen: resumenDecision(decision) || '',
    abrir: () => router.push(
      (esOrden ? `/orden-detalle/${decision.orden.id}` : `/solicitud-detalle/${decision.oferta.solicitud}`) as Href,
    ),
  };
}

async function recordarPorWhatsApp(accion: Extract<AccionItem, { tipo: 'recordar' }>) {
  const { cotizacion } = accion;
  const url = cotizacion.share_url || cotizacion.url_publica;
  if (!url) return;
  const mensaje = mensajeSeguimientoCotizacion({
    clienteNombre: cotizacion.cliente_nombre,
    numeroPublico: cotizacion.numero_publico,
    servicio: cotizacion.servicio_nombre,
    url,
  });
  const via = await abrirWhatsAppCotizacion({ telefono: cotizacion.cliente_telefono, mensaje, url });
  if (via === 'clipboard') showAlert('Mensaje copiado', CLIPBOARD_MENSAJE_COPIADO);
}

export function useAtencionHoyMinimal(enabled: boolean, citas: CitaAgendaPersonal[], citasListas: boolean) {
  const pipelineQuery = usePipelineComercialQuery({ limite: 8, fetchAllEstados: true }, { enabled });
  const cotizacionesQuery = useCotizacionesCanalTallerQuery(enabled);
  const decisionesQuery = useHomeDecisionesQuery(enabled);
  const equipo = useEquipoTallerQuery(enabled);
  const hayEquipo = Boolean(equipo.miembros?.some((m) => m.activo && m.rol === 'mecanico'));

  const items = useMemo(() => construirItemsHoy({
    cotizaciones: cotizacionesQuery.data ?? [],
    citas,
    citasListas,
    filas: pipelineQuery.data?.results ?? [],
    pedidos: (decisionesQuery.data ?? []).map(pedidoDeDecision),
    hayEquipo,
    abrirCaso: navegarAtencionHoy,
  }), [citas, citasListas, cotizacionesQuery.data, decisionesQuery.data, hayEquipo, pipelineQuery.data?.results]);

  const agenda = useMemo(() => agendaDeHoy(citas), [citas]);
  return { items, agenda };
}

export function IconosMensajesNotificaciones() {
  const { alertasNoLeidas } = useAlerts();
  const { totalMensajesNoLeidos } = useChats();
  return (
    <>
      <View>
        <BotonIconoMinimal onPress={() => router.push('/(tabs)/chats' as Href)} label="Mensajes" testID="tablero-minimal-mensajes">
          <MessageCircle size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
        </BotonIconoMinimal>
        {totalMensajesNoLeidos > 0 ? <View style={s.punto} pointerEvents="none" /> : null}
      </View>
      <CampanaNotificacionesV7 desde="taller" />
    </>
  );
}

export function AtencionHoyMinimal({ items }: { items: ItemHoy[] }) {
  const reducir = useReducedMotion();
  const verMontos = useVerMontos();
  const { puede } = useAuth();
  const borradores = useAgenteBorradoresPendientesQuery(puede('servicios'));
  const chats = useChatInboxQuery(true);
  const [abierto, setAbierto] = useState(false);
  const [verTodas, setVerTodas] = useState(false);

  const esperandoRespuesta = (chats.data ?? []).filter((c) => (
    c.contacto_rol !== 'casa_repuestos' && c.contacto_rol !== 'otro'
    && (Boolean(c.cliente_sin_responder) || (c.mensajes_no_leidos || 0) > 0)
  )).length;
  const porRevisar = borradores.data?.count ?? 0;
  const total = items.length + (esperandoRespuesta > 0 ? 1 : 0) + (porRevisar > 0 ? 1 : 0);
  const visibles = verTodas ? items : items.slice(0, 5);

  const recordatorioPendiente = useRef<Extract<AccionItem, { tipo: 'recordar' }> | null>(null);
  const envioRecordatorio = useEnvioConDeshacer(() => {
    const accion = recordatorioPendiente.current;
    recordatorioPendiente.current = null;
    if (accion) void recordarPorWhatsApp(accion);
  }, 'Abriendo el recordatorio…');

  const actuar = useCallback((item: ItemHoy) => {
    haptics.ligero();
    const accion = item.principal;
    if (accion.tipo === 'ruta') router.push(accion.ruta as Href);
    else if (accion.tipo === 'recordar') {
      recordatorioPendiente.current = accion;
      envioRecordatorio.pedirEnvio();
    }
    else item.abrir?.();
  }, []);

  return (
    <>
      {total > 0 ? (
        <View style={[s.card, { marginBottom: 18 }]} testID="tablero-minimal-atencion">
          <Pressable
            onPress={() => { haptics.seleccion(); setAbierto((v) => !v); }}
            style={({ pressed }) => [s.cabecera, pressed && s.presionado]}
            accessibilityRole="button"
            accessibilityState={{ expanded: abierto }}
            accessibilityLabel={`Requieren tu atención, ${total}`}
            testID="tablero-minimal-atencion-toggle"
          >
            <View style={[s.puntoFila, { backgroundColor: MINIMAL_ESTADO.parcial.texto }]} />
            <TextoMinimal peso="medio" size={16} style={s.crece}>Requieren tu atención</TextoMinimal>
            <TextoMinimal size={14} color={MINIMAL.tenue}>{String(total)}</TextoMinimal>
            {abierto
              ? <ChevronDown size={18} color={MINIMAL.tenue} strokeWidth={1.8} />
              : <ChevronRight size={18} color={MINIMAL.tenue} strokeWidth={1.8} />}
          </Pressable>
          {abierto ? (
            <Animated.View entering={reducir ? undefined : FadeIn.duration(180)}>
              {porRevisar > 0 ? (
                <Fila
                  titulo="Borradores del agente por revisar"
                  detalle={`${porRevisar} ${porRevisar === 1 ? 'lista' : 'listas'} para revisar`}
                  accion="Revisar"
                  onPress={() => router.push('/(tabs)/cotizaciones' as Href)}
                />
              ) : null}
              {esperandoRespuesta > 0 ? (
                <Fila
                  titulo="Mensajes"
                  detalle={`${esperandoRespuesta} ${esperandoRespuesta === 1 ? 'cliente espera' : 'clientes esperan'} respuesta`}
                  accion="Responder"
                  onPress={() => router.push('/(tabs)/chats' as Href)}
                />
              ) : null}
              {visibles.map((item) => (
                <Fila
                  key={item.id}
                  titulo={[item.titulo, item.vehiculo].filter(Boolean).join(' · ')}
                  detalle={[item.badge, item.cliente, verMontos ? item.monto : ''].filter(Boolean).join(' · ')}
                  accion={item.principal.etiqueta}
                  onPress={() => actuar(item)}
                  testID={`tablero-minimal-atencion-${item.id}`}
                />
              ))}
              {items.length > 5 ? (
                <Pressable
                  onPress={() => setVerTodas((v) => !v)}
                  style={s.verMas}
                  accessibilityRole="button"
                  accessibilityLabel={verTodas ? 'Ver menos' : `Ver los ${items.length}`}
                >
                  <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                    {verTodas ? 'Ver menos' : `Ver todos (${items.length})`}
                  </TextoMinimal>
                </Pressable>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      ) : null}

    </>
  );
}

export function ProximasCitasMinimal({ citas }: { citas: CitaAgendaPersonal[] }) {
  const abrirAgenda = () => router.push('/(tabs)/calendario' as Href);
  if (citas.length === 0) {
    return (
      <Pressable
        onPress={abrirAgenda}
        style={({ pressed }) => [s.accesoAgenda, pressed && s.presionado]}
        accessibilityRole="button"
        accessibilityLabel="Ver agenda"
        testID="tablero-minimal-agenda-hoy"
      >
        <TextoMinimal size={14} color={MINIMAL.tenue}>Ver agenda</TextoMinimal>
        <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
      </Pressable>
    );
  }
  const ahora = new Date();
  return (
    <View style={[s.card, s.proximas]} testID="tablero-minimal-agenda-hoy">
      <View style={s.cabecera}>
        <TextoMinimal peso="medio" size={16} style={s.crece}>Próximas citas</TextoMinimal>
        <Pressable
          onPress={abrirAgenda}
          style={s.enlace}
          accessibilityRole="button"
          accessibilityLabel="Ver agenda"
        >
          <TextoMinimal size={14} color={MINIMAL.tenue}>Ver agenda</TextoMinimal>
        </Pressable>
      </View>
      {citas.slice(0, 3).map((cita) => {
        const d = parseFechaLocal(cita.fecha_servicio);
        const esHoy = d != null && startOfDay(d).getTime() === startOfDay(ahora).getTime();
        const hora = cita.hora_servicio?.slice(0, 5) || '';
        const fecha = d ? d.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '') : '';
        return <FilaCita key={cita.id} cita={cita} prefijo={esHoy ? hora : [fecha, hora].filter(Boolean).join(' ')} />;
      })}
    </View>
  );
}

function Fila({ titulo, detalle, accion, onPress, testID }: {
  titulo: string;
  detalle: string;
  accion: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.fila, pressed && s.presionado]}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}, ${accion}`}
      testID={testID}
    >
      <View style={s.crece}>
        <TextoMinimal peso="medio" size={15} numberOfLines={1}>{titulo}</TextoMinimal>
        {detalle ? <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1}>{detalle}</TextoMinimal> : null}
      </View>
      {accion.length <= 12 ? (
        <TextoMinimal peso="medio" size={13} color={MINIMAL.secundario} numberOfLines={1}>{accion}</TextoMinimal>
      ) : null}
      <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
    </Pressable>
  );
}

function FilaCita({ cita, prefijo }: { cita: CitaAgendaPersonal; prefijo: string }) {
  const vehiculo = [cita.detalle?.vehiculo_marca, cita.detalle?.vehiculo_modelo].filter(Boolean).join(' ');
  return (
    <Pressable
      onPress={() => router.push(`/cita-agenda-personal/${cita.id}` as Href)}
      style={({ pressed }) => [s.fila, pressed && s.presionado]}
      accessibilityRole="button"
      accessibilityLabel={`Cita ${prefijo}, ${cita.detalle?.servicio_nombre || 'servicio'}`}
      testID={`tablero-minimal-proxima-${cita.id}`}
    >
      <TextoMinimal peso="semi" size={14} style={s.hora}>{prefijo}</TextoMinimal>
      <View style={s.crece}>
        <TextoMinimal peso="medio" size={15} numberOfLines={1}>{cita.detalle?.servicio_nombre || 'Cita'}</TextoMinimal>
        <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1}>
          {[vehiculo, cita.detalle?.vehiculo_patente, cita.mecanico_nombre].filter(Boolean).join(' · ')}
        </TextoMinimal>
      </View>
      <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.8} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  proximas: { marginTop: 20 },
  accesoAgenda: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 44, marginTop: 12 },
  card: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  puntoFila: { width: 8, height: 8, borderRadius: 4 },
  punto: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: MINIMAL_ESTADO.parcial.texto },
  crece: { flex: 1, minWidth: 0 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  hora: { minWidth: 48, maxWidth: '38%' },
  enlace: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  verMas: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: MINIMAL.borde },
  presionado: { opacity: 0.7 },
});
