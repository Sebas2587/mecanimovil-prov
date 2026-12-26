import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, ChevronRight, MessageCircle, Search } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useAgenteTaller } from '@/context/AgenteTallerContext';
import { useAlerts } from '@/context/AlertsContext';
import { useChats } from '@/context/ChatsContext';
import { usePipelineComercialQuery } from '@/hooks/usePipelineComercialQuery';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import {
  useAgenteBorradoresPendientesQuery,
  useAgenteIaActividadQuery,
  useAgenteIaConfigQuery,
} from '@/hooks/useAgenteIaQueries';
import { useEquipoTallerQuery } from '@/hooks/useEquipoTallerQuery';
import { CHAT_INBOX_QUERY_KEY, useChatInboxQuery } from '@/hooks/useChatInboxQuery';
import { invalidateProveedorComercialQueries } from '@/utils/invalidateProveedorComercial';
import websocketService from '@/app/services/websocketService';
import type { InboxChatItem } from '@/services/omnichannelService';
import { obtenerNombreSeguro } from '@/services/ordenesProveedor';
import { agendaProveedorService, type CitaAgendaPersonal } from '@/services/agendaProveedorService';
import { navegarAtencionHoy } from '@/utils/navegarCasoPipeline';
import { omnichannelChatHref } from '@/utils/chatRoutes';
import { consultaSinDatos, textoLista } from '@/utils/cargaHonesta';
import { abrirWhatsAppCotizacion, mensajeSeguimientoCotizacion } from '@/utils/compartirCotizacionCliente';
import { CLIPBOARD_MENSAJE_COPIADO } from '@/utils/entregaCotizacionCopy';
import { showAlert } from '@/utils/platformAlert';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { Transicion } from '@/design-system/motion/Transicion';
import { haptics } from '@/utils/haptics';
import {
  HOME_DECISIONES_QUERY_KEY,
  resumenDecision,
  tituloDecision,
  useHomeDecisionesQuery,
  type Decision,
} from './HomeDecisionesMarketplace';
import {
  agendaDeHoy,
  citasEnAgenda,
  construirItemsHoy,
  filtrarItems,
  FILTROS_HOY,
  type AccionItem,
  type FiltroHoy,
  type ItemHoy,
  type PedidoHoy,
} from './hoy21/modelo';
import { HoyFila, HoyFilaAviso, HoyFiltros, HoyHoja, HoyKpis, HoyTarjeta, tonoPrincipal, type Kpi } from './hoy21/piezas';
import { HOY, TARJETA, texto } from './hoy21/estilos';

const ESCRITORIO = 1024;
/** Bajo este ancho la agenda y el agente bajan debajo de la lista. */
const DOS_COLUMNAS = 1280;
const VISIBLES_MOVIL = 3;

interface HomeAttentionFeedProps {
  enabled?: boolean;
  refreshing?: boolean;
  onRefreshFeed?: () => void;
  onAgendar?: () => void;
}

function fechaLarga(ahora = new Date()): string {
  const t = ahora.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function chatEsperaCliente(chat: InboxChatItem): boolean {
  if (chat.contacto_rol === 'casa_repuestos' || chat.contacto_rol === 'otro') return false;
  return Boolean(chat.cliente_sin_responder) || (chat.mensajes_no_leidos || 0) > 0;
}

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
  haptics.exito();
  if (via === 'clipboard') showAlert('Mensaje copiado', CLIPBOARD_MENSAJE_COPIADO);
}

export function HomeAttentionFeed({
  enabled = true,
  refreshing = false,
  onRefreshFeed,
}: HomeAttentionFeedProps) {
  const { width } = useWindowDimensions();
  const escritorio = Platform.OS === 'web' && width >= ESCRITORIO;
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { usuario, obtenerNombreProveedor } = useAuth();
  const { abrir: abrirAgente } = useAgenteTaller();
  const { alertasNoLeidas } = useAlerts();
  const { totalMensajesNoLeidos } = useChats();

  const [filtro, setFiltro] = useState<FiltroHoy>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [verTodas, setVerTodas] = useState(false);
  const [hoja, setHoja] = useState<ItemHoy | null>(null);
  const buscador = useRef<TextInput>(null);

  const pipelineQuery = usePipelineComercialQuery({ limite: 8, fetchAllEstados: true }, { enabled });
  const cotizacionesQuery = useCotizacionesCanalTallerQuery(enabled);
  const citasActivasQuery = useQuery({
    queryKey: ['citas-activas-proveedor'],
    queryFn: async () => {
      const result = await agendaProveedorService.obtenerCitasActivas();
      if (!result.success || !result.data) return [] as CitaAgendaPersonal[];
      return result.data;
    },
    enabled,
  });
  const borradoresQuery = useAgenteBorradoresPendientesQuery(enabled);
  const decisionesQuery = useHomeDecisionesQuery(enabled);
  const chatsQuery = useChatInboxQuery(enabled);
  const equipo = useEquipoTallerQuery(enabled);
  const agenteConfig = useAgenteIaConfigQuery(enabled && escritorio);
  const agenteActividad = useAgenteIaActividadQuery(enabled && escritorio);

  const hayEquipo = Boolean(equipo.miembros?.some((m) => m.activo && m.rol === 'mecanico'));

  const items = useMemo(() => construirItemsHoy({
    cotizaciones: cotizacionesQuery.data ?? [],
    citas: citasActivasQuery.data ?? [],
    citasListas: citasActivasQuery.isSuccess,
    filas: pipelineQuery.data?.results ?? [],
    pedidos: (decisionesQuery.data ?? []).map(pedidoDeDecision),
    hayEquipo,
    abrirCaso: navegarAtencionHoy,
  }), [citasActivasQuery.data, citasActivasQuery.isSuccess, cotizacionesQuery.data, decisionesQuery.data, hayEquipo, pipelineQuery.data?.results]);

  const citas = useMemo(() => citasActivasQuery.data ?? [], [citasActivasQuery.data]);
  const agenda = useMemo(() => agendaDeHoy(citas), [citas]);

  const conteos = useMemo(() => Object.fromEntries(
    FILTROS_HOY.map((f) => [f.id, filtrarItems(items, f.id).length]),
  ) as Record<FiltroHoy, number>, [items]);

  const filtrados = filtrarItems(items, filtro, busqueda);
  const recortar = !escritorio && filtro === 'todas' && !verTodas && filtrados.length > VISIBLES_MOVIL + 1;
  const visibles = recortar ? filtrados.slice(0, VISIBLES_MOVIL) : filtrados;
  const primeroId = filtrados.find((i) => i.estado !== 'rechazada')?.id;

  const cargandoCifras = consultaSinDatos(cotizacionesQuery) || consultaSinDatos(citasActivasQuery);
  const cargando = cargandoCifras || consultaSinDatos(pipelineQuery) || consultaSinDatos(decisionesQuery);
  const fallo = cotizacionesQuery.isError && cotizacionesQuery.data == null;
  const textoVacio = fallo && filtrados.length === 0
    ? 'No pudimos cargar las cotizaciones.'
    : textoLista(
      cargando,
      filtrados.length,
      'Cargando lo que necesita tu atención.',
      items.length === 0
        ? 'Nada pendiente. Cuando entre una cotización o una aceptación, aparece aquí.'
        : 'No hay casos con este filtro.',
    );

  const porRevisar = borradoresQuery.data?.count ?? 0;
  const esperandoRespuesta = (chatsQuery.data ?? []).filter(chatEsperaCliente).length;
  const cifra = (valor: number) => (cargandoCifras || fallo ? null : valor);

  const elegirFiltro = useCallback((siguiente: FiltroHoy) => {
    setFiltro(siguiente);
    setVerTodas(false);
  }, []);

  const kpis: Kpi[] = [
    {
      id: 'revisar',
      label: 'Por revisar',
      valor: cifra(conteos.revision),
      onPress: () => elegirFiltro('revision'),
    },
    {
      id: 'esperando',
      label: 'Esperando',
      valor: cifra(conteos.vista + items.filter((i) => i.estado === 'enviada').length),
      onPress: () => router.push('/(tabs)/cotizaciones?estado=enviada' as Href),
    },
    {
      id: 'agenda',
      label: 'En agenda',
      valor: cifra(citasEnAgenda(citas)),
      onPress: () => router.push('/(tabs)/calendario?vista=en_agenda' as Href),
    },
    ...(escritorio ? [{
      id: 'agendar',
      label: 'Por agendar',
      valor: cifra(conteos.agendar),
      onPress: () => elegirFiltro('agendar'),
    }] : []),
  ];

  const actuar = useCallback((item: ItemHoy, accion: AccionItem) => {
    if (accion.tipo === 'ruta') router.push(accion.ruta as Href);
    else if (accion.tipo === 'recordar') void recordarPorWhatsApp(accion);
    else item.abrir?.();
  }, []);

  // El chat usa el mismo armado de ruta que el resto de la app.
  const abrirHoja = useCallback((item: ItemHoy) => {
    setHoja({
      ...item,
      secundarias: item.secundarias.map((a) => (
        a.tipo === 'ruta' && a.ruta.startsWith('/chat-omnicanal')
          ? { ...a, ruta: omnichannelChatHref(Number(a.ruta.split('=')[1])) as string }
          : a
      )),
    });
  }, []);

  const refreshAll = useCallback(async () => {
    invalidateProveedorComercialQueries(queryClient);
    await Promise.all([
      pipelineQuery.refetch(),
      cotizacionesQuery.refetch(),
      borradoresQuery.refetch(),
      decisionesQuery.refetch(),
      chatsQuery.refetch(),
      queryClient.invalidateQueries({ queryKey: HOME_DECISIONES_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: CHAT_INBOX_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ['agenda-calendario'] }),
    ]);
    onRefreshFeed?.();
  }, [borradoresQuery, chatsQuery, cotizacionesQuery, decisionesQuery, onRefreshFeed, pipelineQuery, queryClient]);

  useEffect(() => {
    if (refreshing) void refreshAll();
  }, [refreshing, refreshAll]);

  useEffect(() => {
    if (!enabled) return;
    const unsubIa = websocketService.onAgenteIaEvent(() => {
      invalidateProveedorComercialQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: CHAT_INBOX_QUERY_KEY });
    });
    const unsubMensaje = websocketService.onNuevoMensajeChat?.(() => {
      invalidateProveedorComercialQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: CHAT_INBOX_QUERY_KEY });
    });
    const unsubSolicitud = websocketService.onNuevaSolicitud(() => {
      invalidateProveedorComercialQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: HOME_DECISIONES_QUERY_KEY });
    });
    return () => {
      unsubIa();
      unsubMensaje?.();
      unsubSolicitud();
    };
  }, [enabled, queryClient]);

  useEffect(() => {
    if (!escritorio) return;
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        buscador.current?.focus();
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [escritorio]);

  if (!enabled) return null;

  const nombre = usuario?.first_name?.trim() || obtenerNombreProveedor() || 'taller';

  const encabezado = (
    <View style={[s.encabezado, !escritorio && { paddingTop: insets.top }]}>
      <View style={s.saludo}>
        <Text numberOfLines={1} accessibilityRole="header" style={s.hola}>Hola, {nombre}</Text>
        <Text style={texto.menor}>{fechaLarga()}</Text>
      </View>
      {escritorio ? (
        <View style={[s.buscador, TARJETA]}>
          <Search size={18} color={HOY.gris} />
          <TextInput
            ref={buscador}
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Buscar patente, cliente o servicio"
            placeholderTextColor={HOY.gris}
            accessibilityLabel="Buscar patente, cliente o servicio"
            style={s.entrada}
          />
          <Text style={[texto.menor, s.atajo]}>⌘K</Text>
        </View>
      ) : (
        <>
          <Icono label="Mensajes" punto={totalMensajesNoLeidos > 0} onPress={() => router.push('/(tabs)/chats')}>
            <MessageCircle size={22} color={HOY.tinta} />
          </Icono>
          <Icono label="Notificaciones" punto={alertasNoLeidas > 0} onPress={() => router.push('/notificaciones')}>
            <Bell size={22} color={HOY.tinta} />
          </Icono>
        </>
      )}
    </View>
  );

  const avisos = (
    <>
      <HoyFilaAviso
        icono="agente"
        titulo="Agente:"
        detalle={porRevisar > 0
          ? `${porRevisar} ${porRevisar === 1 ? 'lista' : 'listas'} para revisar`
          : 'sin borradores pendientes'}
        onPress={() => (porRevisar > 0 ? elegirFiltro('revision') : abrirAgente())}
      />
      {esperandoRespuesta > 0 ? (
        <HoyFilaAviso
          icono="mensajes"
          titulo="Mensajes:"
          detalle={`${esperandoRespuesta} ${esperandoRespuesta === 1 ? 'cliente espera' : 'clientes esperan'} respuesta`}
          onPress={() => router.push('/(tabs)/chats')}
        />
      ) : null}
    </>
  );

  const cabezaLista = (
    <View style={s.cabeza}>
      <Text accessibilityRole="header" style={texto.titulo}>
        {escritorio ? 'Cotizaciones por estado' : 'Requieren tu acción'}
      </Text>
      <Enlace label="Ver cotizaciones" onPress={() => router.push('/(tabs)/cotizaciones')} />
    </View>
  );

  const filtros = <HoyFiltros activo={filtro} conteos={conteos} onChange={elegirFiltro} />;

  const vacio = textoVacio ? (
    <View style={s.vacio}>
      <Text style={texto.cuerpo}>{textoVacio}</Text>
      {fallo ? <Enlace label="Reintentar" onPress={() => void refreshAll()} /> : null}
    </View>
  ) : null;

  const abrirCita = (cita: CitaAgendaPersonal) => router.push(`/cita-agenda-personal/${cita.id}`);
  const textoAgenda = textoLista(
    consultaSinDatos(citasActivasQuery),
    agenda.length,
    'Cargando la agenda.',
    'No hay citas para hoy.',
  );
  const panelAgenda = (
    <View style={[s.panel, TARJETA]}>
      <View style={s.cabeza}>
        <Text accessibilityRole="header" style={texto.titulo}>Agenda de hoy</Text>
        <Enlace
          label={!escritorio && agenda.length > 1 ? `Ver ${agenda.length} citas` : 'Ver agenda'}
          onPress={() => router.push('/(tabs)/calendario')}
        />
      </View>
      {textoAgenda ? <Text style={texto.menor}>{textoAgenda}</Text> : (escritorio ? agenda : agenda.slice(0, 1)).map((cita) => (
        <Pressable key={cita.id} style={s.cita} onPress={() => abrirCita(cita)} accessibilityRole="button">
          <Text style={[texto.fuerte, texto.cifra]}>{cita.hora_servicio?.slice(0, 5)}</Text>
          <View style={s.crece}>
            <Text numberOfLines={1} style={texto.fuerte}>{cita.detalle?.servicio_nombre || 'Cita'}</Text>
            <Text numberOfLines={1} style={texto.menor}>
              {[[cita.detalle?.vehiculo_marca, cita.detalle?.vehiculo_modelo].filter(Boolean).join(' '), cita.mecanico_nombre].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <ChevronRight size={18} color={HOY.gris} />
        </Pressable>
      ))}
    </View>
  );

  const hojaAcciones = <HoyHoja item={hoja} onClose={() => setHoja(null)} onActuar={actuar} />;

  if (!escritorio) {
    return (
      <View style={s.movil}>
        {encabezado}
        <HoyKpis kpis={kpis} />
        {avisos}
        {cabezaLista}
        {filtros}
        {vacio ?? visibles.map((item) => (
          <Transicion key={item.id}>
            <HoyTarjeta item={item} tono={tonoPrincipal(item, item.id === primeroId)} onActuar={actuar} onMas={abrirHoja} />
          </Transicion>
        ))}
        {recortar ? (
          <Transicion entrar={false}>
            <AnimatedPressable
              style={[s.verMas, TARJETA]}
              onPress={() => {
                haptics.ligero();
                setVerTodas(true);
              }}
              accessibilityRole="button"
            >
              <Text style={texto.fuerte}>Ver {filtrados.length - VISIBLES_MOVIL} más</Text>
            </AnimatedPressable>
          </Transicion>
        ) : null}
        <Transicion entrar={false}>{panelAgenda}</Transicion>
        {hojaAcciones}
      </View>
    );
  }

  const eventos = agenteActividad.data?.eventos_recientes ?? [];
  const agenteActivo = agenteConfig.data?.habilitado && agenteConfig.data.agente_ia_disponible_en_plan !== false;

  return (
    <View style={s.web}>
      {encabezado}
      <HoyKpis kpis={kpis} />
      <View style={width < DOS_COLUMNAS ? s.apiladas : s.columnas}>
        <View style={[width >= DOS_COLUMNAS && s.principal, s.panel, TARJETA]}>
          {cabezaLista}
          {filtros}
          {vacio ?? visibles.map((item) => (
            <Transicion key={item.id}>
              <HoyFila item={item} tono={tonoPrincipal(item, item.id === primeroId)} onActuar={actuar} onMas={abrirHoja} />
            </Transicion>
          ))}
        </View>
        <View style={width < DOS_COLUMNAS ? s.apiladas : s.lateral}>
          {panelAgenda}
          <View style={[s.panel, TARJETA]}>
            <View style={s.cabeza}>
              <Text accessibilityRole="header" style={texto.titulo}>Actividad del agente</Text>
              {agenteActivo ? <Text style={[texto.menor, s.activo]}>● Activo</Text> : null}
            </View>
            {avisos}
            {eventos.slice(0, 4).map((evento) => (
              <Pressable
                key={evento.conversation_id}
                style={s.cita}
                onPress={() => router.push(omnichannelChatHref(evento.conversation_id))}
                accessibilityRole="button"
              >
                <View style={s.crece}>
                  <Text numberOfLines={1} style={texto.fuerte}>{evento.cliente_nombre || 'Cliente'}</Text>
                  <Text numberOfLines={1} style={texto.menor}>{evento.estado_label}</Text>
                </View>
                <ChevronRight size={18} color={HOY.gris} />
              </Pressable>
            ))}
            <AnimatedPressable style={s.botonSuave} onPress={() => { haptics.ligero(); router.push('/configuracion-agente-ia'); }} accessibilityRole="button">
              <Text style={texto.fuerte}>Abrir agente</Text>
            </AnimatedPressable>
          </View>
        </View>
      </View>
      {hojaAcciones}
    </View>
  );
}

function Enlace({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <AnimatedPressable onPress={() => { haptics.ligero(); onPress(); }} style={s.enlace} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={[texto.fuerte, { color: HOY.gris }]}>{label}</Text>
    </AnimatedPressable>
  );
}

function Icono({ label, punto, onPress, children }: {
  label: string;
  punto: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatedPressable onPress={() => { haptics.ligero(); onPress(); }} style={s.icono} accessibilityRole="button" accessibilityLabel={label}>
      {children}
      {punto ? <View style={s.punto} /> : null}
    </AnimatedPressable>
  );
}

const s = StyleSheet.create({
  movil: { gap: 10, width: '100%' },
  web: { gap: 14, width: '100%' },
  crece: { flex: 1, minWidth: 0 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saludo: { flex: 1, minWidth: 0 },
  hola: { ...texto.titulo, fontSize: 22, lineHeight: 28 },
  buscador: { flexDirection: 'row', alignItems: 'center', gap: 8, width: 340, minHeight: 44, paddingHorizontal: 14 },
  entrada: { ...texto.cuerpo, fontSize: 16, flex: 1, minWidth: 0, paddingVertical: 8 },
  atajo: { backgroundColor: HOY.suave, borderRadius: 6, paddingHorizontal: 6 },
  icono: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  punto: { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: HOY.marca },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  enlace: { minHeight: 44, justifyContent: 'center' },
  vacio: { paddingVertical: 16, paddingHorizontal: 4, gap: 4 },
  verMas: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  panel: { padding: 14, gap: 8 },
  cita: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: 1, borderTopColor: HOY.linea },
  columnas: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  principal: { flex: 1, minWidth: 0 },
  lateral: { width: 300, gap: 14 },
  apiladas: { gap: 14 },
  activo: { color: '#0A6B4A' },
  botonSuave: { minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: HOY.suave },
});

export default HomeAttentionFeed;
