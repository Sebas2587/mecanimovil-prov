import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import {
  Calendar,
  Ellipsis,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Wallet,
  Wrench,
  X,
} from 'lucide-react-native';
import {
  BotonIconoMinimal,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL, MINIMAL_ESTADO } from '@/components/minimal/tokens';
import { useAuth } from '@/context/AuthContext';
import { useVerMontos } from '@/hooks/useVerMontos';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import { useChatInboxQuery } from '@/hooks/useChatInboxQuery';
import {
  useHomeDecisionesQuery,
  tituloDecision,
  resumenDecision,
} from '@/components/home/HomeDecisionesMarketplace';
import { agendaProveedorService, type CitaAgendaPersonal } from '@/services/agendaProveedorService';
import {
  AtencionHoyMinimal,
  ProximasCitasMinimal,
  IconosMensajesNotificaciones,
  useAtencionHoyMinimal,
} from '@/components/minimal/AtencionHoyMinimal';
import { esCitaFuturaSinIniciar } from '@/utils/tableroTallerMinimal';
import { haptics } from '@/utils/haptics';
import {
  construirTableroTaller,
  filtrarTableroTaller,
  type ItemTableroTaller,
} from '@/utils/tableroTallerMinimal';

export type TableroTallerMinimalProps = {
  enabled?: boolean;
  onAgendar?: () => void;
  onRefreshExtra?: () => Promise<void> | void;
  soloMecanico?: boolean;
};

function esDeHoy(iso: string | null | undefined, ahora: Date): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === ahora.getFullYear()
    && d.getMonth() === ahora.getMonth()
    && d.getDate() === ahora.getDate()
  );
}

export function TableroTallerMinimal({
  enabled = true,
  onAgendar,
  onRefreshExtra,
  soloMecanico = false,
}: TableroTallerMinimalProps) {
  const interCargada = useFuenteMinimal();
  const reducir = useReducedMotion();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { esMecanicoEquipo, puede } = useAuth();
  const verMontos = useVerMontos();
  const modoMecanico = soloMecanico || esMecanicoEquipo;

  const [busquedaAbierta, setBusquedaAbierta] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const citasActivasQuery = useQuery({
    queryKey: ['tablero-minimal', 'citas-activas'],
    queryFn: async (): Promise<CitaAgendaPersonal[]> => {
      const res = await agendaProveedorService.obtenerCitasActivas();
      return res.success && Array.isArray(res.data) ? res.data : [];
    },
    enabled,
    staleTime: 25_000,
  });

  const citasCerradasQuery = useQuery({
    queryKey: ['tablero-minimal', 'citas-cerradas-hoy'],
    queryFn: async (): Promise<CitaAgendaPersonal[]> => {
      const res = await agendaProveedorService.obtenerCitasCerradas();
      if (!res.success || !Array.isArray(res.data)) return [];
      const ahora = new Date();
      return res.data.filter((c) => esDeHoy(c.cerrada_en, ahora)).slice(0, 10);
    },
    enabled,
    staleTime: 45_000,
  });

  const cotizacionesQuery = useCotizacionesCanalTallerQuery(enabled && !modoMecanico && puede('servicios'));
  const chatInboxQuery = useChatInboxQuery(enabled && !modoMecanico);
  const decisionesQuery = useHomeDecisionesQuery(enabled && !modoMecanico && puede('servicios'));

  const todasCitas = useMemo(() => {
    const mapa = new Map<number, CitaAgendaPersonal>();
    for (const c of citasActivasQuery.data ?? []) mapa.set(c.id, c);
    for (const c of citasCerradasQuery.data ?? []) {
      if (!mapa.has(c.id)) mapa.set(c.id, c);
    }
    return Array.from(mapa.values());
  }, [citasActivasQuery.data, citasCerradasQuery.data]);

  const gruposBase = useMemo(() => construirTableroTaller(todasCitas), [todasCitas]);
  const citasActivas = useMemo(() => citasActivasQuery.data ?? [], [citasActivasQuery.data]);
  const atencion = useAtencionHoyMinimal(enabled && !modoMecanico, citasActivas, citasActivasQuery.isSuccess);
  const idsEnTablero = useMemo(
    () => new Set(gruposBase.flatMap((g) => g.items.map((it) => it.id))),
    [gruposBase],
  );
  // El avance de una cita ya visible en el tablero no se repite en «Requieren tu atención».
  const itemsAtencion = useMemo(
    () => atencion.items.filter((item) => !(
      item.estado === 'taller'
      && item.id.startsWith('cita-')
      && idsEnTablero.has(Number(item.id.slice(5)))
    )),
    [atencion.items, idsEnTablero],
  );
  const citasProximas = useMemo(() => {
    const ahora = new Date();
    const mapa = new Map<number, CitaAgendaPersonal>();
    for (const c of [...atencion.agenda, ...citasActivas.filter((x) => esCitaFuturaSinIniciar(x, ahora))]) {
      if (c.estado === 'cancelada' || c.estado === 'cerrada' || idsEnTablero.has(c.id)) continue;
      mapa.set(c.id, c);
    }
    return Array.from(mapa.values())
      .sort((a, b) => (a.fecha_servicio || '').localeCompare(b.fecha_servicio || '')
        || (a.hora_servicio || '').localeCompare(b.hora_servicio || ''))
      .slice(0, 3);
  }, [atencion.agenda, citasActivas, idsEnTablero]);
  const grupos = useMemo(
    () => filtrarTableroTaller(gruposBase, busqueda),
    [gruposBase, busqueda],
  );
  const totalAutos = useMemo(
    () => gruposBase.reduce((acc, g) => acc + g.items.length, 0),
    [gruposBase],
  );
  const totalVisible = useMemo(
    () => grupos.reduce((acc, g) => acc + g.items.length, 0),
    [grupos],
  );

  const cotizacionesPendientes = useMemo(
    () => (cotizacionesQuery.data ?? []).filter((c) => c.estado === 'borrador' || c.estado === 'enviada').length,
    [cotizacionesQuery.data],
  );
  const chatsSinResponder = useMemo(
    () => (chatInboxQuery.data ?? []).filter((c) => Boolean(c.cliente_sin_responder) || (c.mensajes_no_leidos || 0) > 0).length,
    [chatInboxQuery.data],
  );
  const decisiones = decisionesQuery.data ?? [];

  const columnas = width >= 1024 ? 3 : width >= 360 ? 2 : 1;
  const cargando = citasActivasQuery.isLoading && todasCitas.length === 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        citasActivasQuery.refetch(),
        citasCerradasQuery.refetch(),
        onRefreshExtra ? Promise.resolve(onRefreshExtra()) : Promise.resolve(),
      ]);
      void queryClient.invalidateQueries({ queryKey: ['cotizaciones-canal-taller'] });
    } finally {
      setRefreshing(false);
    }
  }, [citasActivasQuery, citasCerradasQuery, onRefreshExtra, queryClient]);

  const abrirItem = useCallback((item: ItemTableroTaller) => {
    haptics.ligero();
    router.push(('/cita-agenda-personal/' + item.cita.id) as Href);
  }, []);

  const toggleBusqueda = useCallback(() => {
    haptics.seleccion();
    setBusquedaAbierta((prev) => {
      if (prev) setBusqueda('');
      return !prev;
    });
  }, []);

  return (
    <FuenteMinimalContext.Provider value={interCargada}>
      <View style={styles.screen} testID="tablero-taller-minimal">
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 28) + 72,
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={MINIMAL.tinta}
            />
          }
        >
          <View style={styles.contenedor}>
            {/* Encabezado */}
            <View style={styles.header}>
              <View style={styles.flex}>
                <TextoMinimal peso="semi" size={width < 420 ? 26 : 30} style={styles.titulo} accessibilityRole="header">
                  En el taller
                </TextoMinimal>
                <TextoMinimal size={15} color={MINIMAL.tenue} numberOfLines={1} style={styles.subtitulo} testID="tablero-minimal-subtitulo">
                  {`${totalAutos} ${totalAutos === 1 ? 'auto' : 'autos'}`}
                </TextoMinimal>
              </View>
              <View style={styles.headerAcciones}>
                {!modoMecanico ? <IconosMensajesNotificaciones /> : null}
                <BotonIconoMinimal
                  onPress={toggleBusqueda}
                  label={busquedaAbierta ? 'Cerrar búsqueda' : 'Buscar en el taller'}
                  testID="tablero-minimal-buscar-btn"
                >
                  {busquedaAbierta ? (
                    <X size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                  ) : (
                    <Search size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                  )}
                </BotonIconoMinimal>
                <BotonIconoMinimal
                  onPress={() => {
                    haptics.seleccion();
                    setMenuAbierto(true);
                  }}
                  label="Más opciones del taller"
                  testID="tablero-minimal-opciones-btn"
                >
                  <Ellipsis size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                </BotonIconoMinimal>
              </View>
            </View>

            {/* v7: accesos a Clientes, Agenda y Servicios desde Taller */}
            {!modoMecanico ? (
              <View style={styles.accesosV7} testID="v7-accesos-taller">
                {([
                  ['Clientes', '/(tabs)/bandeja'],
                  ['Agenda', '/(tabs)/calendario'],
                  ['Servicios', '/(tabs)/ordenes'],
                ] as const).map(([etiqueta, ruta]) => (
                  <Pressable
                    key={etiqueta}
                    onPress={() => router.push(ruta as Href)}
                    style={({ pressed }) => [styles.accesoV7, pressed && { opacity: 0.7 }]}
                    accessibilityRole="button"
                    accessibilityLabel={etiqueta}
                    testID={`v7-acceso-${etiqueta.toLowerCase()}`}
                  >
                    <TextoMinimal peso="medio" size={15} color={MINIMAL.tintaSuave}>{etiqueta}</TextoMinimal>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {/* Buscador inline */}
            {busquedaAbierta ? (
              <Animated.View
                entering={reducir ? undefined : FadeIn.duration(180)}
                style={styles.buscadorWrap}
              >
                <Search size={17} color={MINIMAL.apagado} strokeWidth={1.8} />
                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="Patente, vehículo, cliente o servicio"
                  placeholderTextColor={MINIMAL.apagado}
                  style={[styles.buscadorInput, interCargada ? styles.inputInter : null]}
                  autoFocus={Platform.OS !== 'web'}
                  returnKeyType="search"
                  accessibilityLabel="Buscar auto en el taller"
                  testID="tablero-minimal-buscar-input"
                />
                {busqueda.length > 0 ? (
                  <Pressable
                    onPress={() => setBusqueda('')}
                    style={styles.limpiarBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Limpiar búsqueda"
                  >
                    <X size={16} color={MINIMAL.tenue} strokeWidth={1.8} />
                  </Pressable>
                ) : null}
              </Animated.View>
            ) : null}

            {!modoMecanico && !busqueda.trim() ? (
              <AtencionHoyMinimal items={itemsAtencion} />
            ) : null}

            {/* Cuerpo */}
            {cargando ? (
              <View style={styles.centro}>
                <ActivityIndicator color={MINIMAL.tinta} />
              </View>
            ) : totalVisible === 0 ? (
              <View style={styles.vacioCard} testID="tablero-minimal-vacio">
                <TextoMinimal peso="medio" size={17} color={MINIMAL.tinta}>
                  {busqueda.trim() ? 'Sin coincidencias' : 'Tu taller está despejado'}
                </TextoMinimal>
                <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.vacioSub}>
                  {busqueda.trim()
                    ? 'Prueba con otra patente, modelo o cliente.'
                    : 'Cuando agendes o recibas un vehículo aparecerá aquí ordenado por etapa.'}
                </TextoMinimal>
                {!busqueda.trim() && !modoMecanico && onAgendar ? (
                  <Pressable
                    onPress={() => {
                      haptics.ligero();
                      onAgendar();
                    }}
                    style={({ pressed }) => [styles.btnBlanco, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Agendar cita"
                  >
                    <TextoMinimal peso="semi" size={15} color={MINIMAL.sobreBlanco}>
                      Agendar cita
                    </TextoMinimal>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={styles.etapasLista}>
                {grupos.map((grupo) => {
                  if (grupo.items.length === 0) return null;
                  const dotColor = MINIMAL_ESTADO[grupo.tono].texto;
                  return (
                    <View key={grupo.etapa} style={styles.etapaBloque} testID={`tablero-etapa-${grupo.etapa}`}>
                      <View style={styles.etapaHeader}>
                        <View style={styles.etapaTituloWrap}>
                          <View style={[styles.punto, { backgroundColor: dotColor }]} />
                          <TextoMinimal peso="medio" size={15} color={MINIMAL.tinta}>
                            {grupo.titulo}
                          </TextoMinimal>
                        </View>
                        <TextoMinimal size={14} color={MINIMAL.apagado} style={styles.tabular}>
                          {String(grupo.items.length)}
                        </TextoMinimal>
                      </View>

                      <View style={styles.grid}>
                        {grupo.items.map((item) => (
                          <Pressable
                            key={item.id}
                            onPress={() => abrirItem(item)}
                            style={({ pressed }) => [
                              styles.card,
                              columnas === 1
                                ? styles.cardCol1
                                : columnas === 3
                                  ? styles.cardCol3
                                  : styles.cardCol2,
                              pressed && styles.presionado,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`${item.vehiculo}, ${item.patente || 'sin patente'}, ${grupo.titulo}, ${item.tiempoTexto}`}
                            testID={`tablero-card-${item.id}`}
                          >
                            <View style={styles.cardTop}>
                              {item.patente ? (
                                <PlacaPatente texto={item.patente} />
                              ) : (
                                <View style={styles.folioChip}>
                                  <TextoMinimal peso="medio" size={11} color={MINIMAL.secundario}>
                                    {`N.º ${item.cita.numero_publico || item.id}`}
                                  </TextoMinimal>
                                </View>
                              )}
                            </View>
                            <TextoMinimal peso="semi" size={16} numberOfLines={1} style={styles.cardVehiculo}>
                              {item.vehiculo}
                            </TextoMinimal>
                            {item.tiempoTexto ? (
                              <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1} style={styles.cardTiempo}>
                                {item.tiempoTexto}
                              </TextoMinimal>
                            ) : null}
                            {item.mecanico && !modoMecanico ? (
                              <TextoMinimal size={12} color={MINIMAL.apagado} numberOfLines={1} style={styles.cardMec}>
                                {item.mecanico}
                              </TextoMinimal>
                            ) : null}
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
            {!modoMecanico && !busqueda.trim() && !cargando ? (
              <ProximasCitasMinimal citas={citasProximas} />
            ) : null}
          </View>
        </ScrollView>

        {/* Hoja inferior ··· con accesos secundarios de Hoy */}
        <Modal
          visible={menuAbierto}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuAbierto(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setMenuAbierto(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar opciones"
            />
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]} testID="tablero-minimal-sheet">
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={18}>Taller</TextoMinimal>
                <Pressable
                  onPress={() => setMenuAbierto(false)}
                  style={styles.sheetCerrar}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar"
                >
                  <X size={18} color={MINIMAL.tenue} strokeWidth={1.8} />
                </Pressable>
              </View>

              {!modoMecanico && onAgendar ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onAgendar();
                  }}
                  style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                  accessibilityRole="button"
                  accessibilityLabel="Agendar cita rápida"
                >
                  <Plus size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16} style={styles.flex}>Agendar cita</TextoMinimal>
                </Pressable>
              ) : null}

              {!modoMecanico ? (
                <>
                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      router.push('/cotizaciones' as Href);
                    }}
                    style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Ver cotizaciones"
                  >
                    <FileText size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16} style={styles.flex}>Cotizaciones</TextoMinimal>
                    {cotizacionesPendientes > 0 ? (
                      <TextoMinimal size={14} color={MINIMAL.apagado}>{String(cotizacionesPendientes)}</TextoMinimal>
                    ) : null}
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      router.push('/chats' as Href);
                    }}
                    style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Ver mensajes"
                  >
                    <MessageCircle size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16} style={styles.flex}>Mensajes</TextoMinimal>
                    {chatsSinResponder > 0 ? (
                      <TextoMinimal size={14} color={MINIMAL.apagado}>{String(chatsSinResponder)}</TextoMinimal>
                    ) : null}
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      router.push('/calendario' as Href);
                    }}
                    style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Ver agenda"
                  >
                    <Calendar size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16} style={styles.flex}>Agenda</TextoMinimal>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      router.push('/ordenes' as Href);
                    }}
                    style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Ver órdenes"
                  >
                    <Wrench size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16} style={styles.flex}>Todas las órdenes</TextoMinimal>
                  </Pressable>

                  {verMontos ? (
                    <Pressable
                      onPress={() => {
                        setMenuAbierto(false);
                        router.push('/caja-taller' as Href);
                      }}
                      style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                      accessibilityRole="button"
                      accessibilityLabel="Ir a caja del taller"
                    >
                      <Wallet size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                      <TextoMinimal peso="medio" size={16} style={styles.flex}>Caja del taller</TextoMinimal>
                    </Pressable>
                  ) : null}
                </>
              ) : null}

              {!modoMecanico && decisiones.length > 0 ? (
                <View style={styles.decisionesBloque}>
                  <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado} style={styles.decisionesTitulo}>
                    Solicitudes por responder
                  </TextoMinimal>
                  {decisiones.slice(0, 3).map((d) => {
                    const key = d.kind === 'orden' ? `ord-${d.orden.id}` : `of-${d.oferta.id}`;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => {
                          setMenuAbierto(false);
                          router.push(
                            (d.kind === 'orden'
                              ? `/orden-detalle/${d.orden.id}`
                              : `/solicitud-detalle/${d.oferta.solicitud}`) as Href,
                          );
                        }}
                        style={({ pressed }) => [styles.sheetItem, pressed && styles.presionado]}
                        accessibilityRole="button"
                        accessibilityLabel={tituloDecision(d)}
                      >
                        <View style={styles.flex}>
                          <TextoMinimal peso="medio" size={15} numberOfLines={1}>
                            {tituloDecision(d)}
                          </TextoMinimal>
                          {resumenDecision(d) ? (
                            <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1}>
                              {resumenDecision(d)}
                            </TextoMinimal>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          </View>
        </Modal>
      </View>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  accesosV7: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  accesoV7: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center',
    backgroundColor: MINIMAL.tarjeta, borderWidth: 1, borderColor: MINIMAL.bordeChip,
  },
  screen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  scrollContent: {
    paddingHorizontal: 18,
  },
  contenedor: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 20,
  },
  titulo: {
    letterSpacing: -0.6,
  },
  subtitulo: {
    marginTop: 4,
  },
  headerAcciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buscadorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 48,
    marginBottom: 18,
  },
  buscadorInput: {
    flex: 1,
    minWidth: 0,
    color: MINIMAL.tinta,
    fontSize: 16,
    paddingVertical: 10,
  },
  inputInter: {
    fontFamily: 'Inter_400Regular',
  },
  limpiarBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  avisoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 16,
    paddingHorizontal: 14,
    minHeight: 46,
    marginBottom: 18,
  },
  centro: {
    paddingVertical: 64,
    alignItems: 'center',
  },
  vacioCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 22,
    gap: 8,
  },
  vacioSub: {
    lineHeight: 20,
  },
  btnBlanco: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    minHeight: 46,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etapasLista: {
    gap: 24,
  },
  etapaBloque: {
    gap: 12,
  },
  etapaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  etapaTituloWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 16,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  cardCol1: {
    width: '100%',
  },
  cardCol2: {
    width: '48.2%',
    flexGrow: 1,
    maxWidth: '49.2%',
  },
  cardCol3: {
    width: '31.8%',
    flexGrow: 1,
    maxWidth: '32.6%',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  folioChip: {
    backgroundColor: MINIMAL.chip,
    borderWidth: 1,
    borderColor: MINIMAL.bordePlaca,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cardVehiculo: {
    letterSpacing: -0.2,
  },
  cardTiempo: {
    marginTop: 4,
  },
  cardMec: {
    marginTop: 4,
  },
  presionado: {
    opacity: 0.72,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#141416',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sheetCerrar: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  decisionesBloque: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  decisionesTitulo: {
    marginBottom: 6,
  },
});
