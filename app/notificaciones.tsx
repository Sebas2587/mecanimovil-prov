import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellOff, CalendarDays, Check, CreditCard, Eye, Plus, Wrench, X } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useAlerts, type Alerta } from '@/context/AlertsContext';
import { useSenalRed } from '@/hooks/useSenalRed';
import { TextoMinimal, ChipFiltro } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import {
  AvisoSinConexionV7,
  EncabezadoV7,
  EsqueletoFilasV7,
  EstadoV7,
  v7Styles,
} from '@/components/v7/piezasV7';
import {
  agruparPorDia,
  categoriaAviso,
  destinoAviso,
  horaAviso,
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasLeidas,
  type CategoriaAviso,
  type NotificacionServidor,
  NOTIFICACIONES_V7_KEY,
} from '@/services/notificacionesV7Service';


type ItemCentro = {
  clave: string;
  servidorId?: number;
  alertaId?: string;
  titulo: string;
  mensaje: string;
  fecha: string;
  leida: boolean;
  categoria: CategoriaAviso;
  destino: string | null;
};

const ICONOS: Record<CategoriaAviso, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  aprobacion: Check,
  hora: CalendarDays,
  enlace: Eye,
  pago: CreditCard,
  extra: Plus,
  asignado: Wrench,
  rechazo: X,
  otro: Bell,
};

function categoriaAlerta(a: Alerta): CategoriaAviso {
  if (a.tipo === 'orden_asignada_mecanico') return 'asignado';
  if (a.tipo === 'checklist_pendiente') return 'asignado';
  if (a.tipo === 'pago_expirado') return 'pago';
  return 'otro';
}

function origenDesde(desde: string | undefined, esMecanico: boolean): string {
  if (desde === 'taller') return 'Taller';
  if (desde === 'cuenta') return 'Cuenta';
  if (desde === 'trabajos' || esMecanico) return 'Mis trabajos';
  return 'Cotizaciones';
}

/** Centro de notificaciones (diseño v7): Hoy / Antes, filtro de no leídos y marcar todas. */
export default function NotificacionesScreen() {
  const { esMecanicoEquipo, usuario } = useAuth();
  const params = useLocalSearchParams<{ desde?: string | string[] }>();
  const desde = Array.isArray(params.desde) ? params.desde[0] : params.desde;
  const { alertasVisibles, marcarComoLeida } = useAlerts();
  const enLinea = useSenalRed();
  const queryClient = useQueryClient();
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [marcando, setMarcando] = useState(false);

  const query = useQuery({
    queryKey: [NOTIFICACIONES_V7_KEY, usuario?.id ?? null],
    queryFn: listarNotificaciones,
    staleTime: 15_000,
  });
  const { refetch } = query;
  useFocusEffect(useCallback(() => { void refetch(); }, [refetch]));

  const items = useMemo<ItemCentro[]>(() => {
    const servidor: ItemCentro[] = (query.data ?? []).map((n: NotificacionServidor) => ({
      clave: `srv-${n.id}`,
      servidorId: n.id,
      titulo: n.titulo,
      mensaje: n.mensaje,
      fecha: n.fecha_creacion,
      leida: n.leida,
      categoria: categoriaAviso(n),
      destino: destinoAviso(n, Boolean(esMecanicoEquipo)),
    }));
    const locales: ItemCentro[] = alertasVisibles
      .filter((a) => !esMecanicoEquipo || a.tipo === 'orden_asignada_mecanico' || a.tipo === 'checklist_pendiente')
      .map((a) => ({
        clave: `loc-${a.id}`,
        alertaId: a.id,
        titulo: a.titulo,
        mensaje: esMecanicoEquipo ? a.mensaje.replace(/\$\s?\d[\d.,]*/g, '').trim() : a.mensaje,
        fecha: (a.fecha instanceof Date ? a.fecha : new Date(a.fecha)).toISOString(),
        leida: a.leida,
        categoria: categoriaAlerta(a),
        destino: a.accion?.ruta ?? null,
      }));
    return [...servidor, ...locales].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [query.data, alertasVisibles, esMecanicoEquipo]);

  const noLeidas = items.filter((i) => !i.leida).length;
  const visibles = soloNoLeidas ? items.filter((i) => !i.leida) : items;
  const grupos = agruparPorDia(visibles.map((i) => ({ ...i, fecha_creacion: i.fecha })));

  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace(esMecanicoEquipo ? '/' : '/cotizaciones');
  };

  const abrir = async (item: ItemCentro) => {
    if (!item.leida) {
      if (item.alertaId) marcarComoLeida(item.alertaId);
      if (item.servidorId !== undefined) {
        queryClient.setQueryData<NotificacionServidor[]>([NOTIFICACIONES_V7_KEY, usuario?.id ?? null], (prev) =>
          prev?.map((n) => (n.id === item.servidorId ? { ...n, leida: true } : n)),
        );
        try {
          await marcarNotificacionLeida(item.servidorId);
        } catch {
          void refetch();
        }
      }
    }
    if (item.destino) router.push(item.destino as never);
  };

  const marcarTodas = async () => {
    if (marcando || noLeidas === 0) return;
    setMarcando(true);
    try {
      items.filter((i) => !i.leida && i.alertaId).forEach((i) => marcarComoLeida(i.alertaId as string));
      queryClient.setQueryData<NotificacionServidor[]>([NOTIFICACIONES_V7_KEY, usuario?.id ?? null], (prev) =>
        prev?.map((n) => ({ ...n, leida: true })),
      );
      await marcarTodasLeidas();
    } catch {
      void refetch();
    } finally {
      setMarcando(false);
    }
  };

  const cargando = query.isLoading;
  const errorSinDatos = query.isError && !query.data && items.length === 0;

  const renderGrupo = (titulo: string, lista: ItemCentro[]) => {
    if (lista.length === 0) return null;
    return (
      <View style={s.grupo}>
        <TextoMinimal peso="medio" size={14} color={MINIMAL.apagado} style={s.grupoTitulo}>{titulo}</TextoMinimal>
        <View style={s.tarjeta}>
          {lista.map((item, idx) => {
            const Icono = ICONOS[item.categoria];
            return (
              <Pressable
                key={item.clave}
                onPress={() => void abrir(item)}
                style={({ pressed }) => [s.fila, idx < lista.length - 1 && s.borde, pressed && { opacity: 0.65 }]}
                accessibilityRole="button"
                accessibilityLabel={`${item.titulo}. ${item.mensaje}. ${item.leida ? 'Leída' : 'No leída'}`}
                testID={`v7-aviso-${item.clave}`}
              >
                <View style={s.icono}>
                  <Icono size={18} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
                </View>
                <View style={s.textos}>
                  <TextoMinimal peso={item.leida ? 'medio' : 'semi'} size={16} numberOfLines={2}>{item.titulo}</TextoMinimal>
                  {item.mensaje ? (
                    <TextoMinimal size={14} color={MINIMAL.apagado} numberOfLines={2} style={{ marginTop: 2 }}>{item.mensaje}</TextoMinimal>
                  ) : null}
                </View>
                <View style={s.derecha}>
                  <TextoMinimal size={13} color={MINIMAL.apagado}>{horaAviso(item.fecha)}</TextoMinimal>
                  {!item.leida ? <View style={s.punto} accessibilityLabel="No leída" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={v7Styles.pantalla} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={v7Styles.contenido}
        refreshControl={<RefreshControl refreshing={query.isRefetching && !cargando} onRefresh={() => void refetch()} tintColor={MINIMAL.tinta} />}
        showsVerticalScrollIndicator={false}
      >
        <EncabezadoV7
          volver={origenDesde(desde, Boolean(esMecanicoEquipo))}
          onBack={volver}
          titulo="Notificaciones"
          accion={noLeidas > 0 ? 'Marcar como leídas' : undefined}
          onAccion={() => void marcarTodas()}
          accionDeshabilitada={marcando}
        />
        <AvisoSinConexionV7 visible={enLinea === false} />

        {cargando ? (
          <EsqueletoFilasV7 grupos={[4, 2]} />
        ) : errorSinDatos ? (
          enLinea === false ? (
            <EstadoV7
              tipo="sin-conexion"
              titulo="Sin conexión"
              detalle="Cuando vuelva la conexión podrás ver tus avisos."
              accion="Reintentar"
              onAccion={() => void refetch()}
            />
          ) : (
            <EstadoV7
              tipo="error"
              titulo="No pudimos cargar tus avisos"
              detalle="Revisa tu conexión e inténtalo de nuevo."
              accion="Reintentar"
              onAccion={() => void refetch()}
            />
          )
        ) : (
          <>
            <View style={s.filtros}>
              <ChipFiltro etiqueta="Todas" activo={!soloNoLeidas} onPress={() => setSoloNoLeidas(false)} testID="v7-filtro-todas" />
              <ChipFiltro
                etiqueta={`No leídas · ${noLeidas}`}
                activo={soloNoLeidas}
                onPress={() => setSoloNoLeidas(true)}
                testID="v7-filtro-no-leidas"
              />
            </View>
            {items.length === 0 && (query.isError || enLinea === false) ? (
              <EstadoV7
                tipo="sin-conexion"
                titulo="Sin conexión"
                detalle="Cuando vuelva la conexión podrás ver tus avisos."
                accion="Reintentar"
                onAccion={() => void refetch()}
              />
            ) : items.length === 0 ? (
              <EstadoV7
                tipo="vacio"
                Icono={BellOff}
                titulo="No tienes avisos"
                detalle={esMecanicoEquipo
                  ? 'Aquí verás los trabajos que te asignen y los extras de tus órdenes.'
                  : 'Aquí verás cuando un cliente abra, apruebe, pida hora o pague.'}
                accion="Actualizar"
                onAccion={() => void refetch()}
              />
            ) : visibles.length === 0 ? (
              <EstadoV7
                tipo="vacio"
                Icono={Check}
                titulo="Estás al día"
                detalle="No tienes avisos sin leer."
                accion="Ver todas"
                onAccion={() => setSoloNoLeidas(false)}
              />
            ) : (
              <>
                {renderGrupo('Hoy', grupos.hoy)}
                {renderGrupo('Antes', grupos.antes)}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  filtros: { flexDirection: 'row', gap: 8, marginBottom: 20, flexWrap: 'wrap' },
  grupo: { marginBottom: 24 },
  grupoTitulo: { marginBottom: 8, marginLeft: 4 },
  tarjeta: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: MINIMAL.borde,
    overflow: 'hidden',
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 14, paddingVertical: 12 },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.07)' },
  icono: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1F1F23', alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, minWidth: 0 },
  derecha: { alignItems: 'flex-end', gap: 8, minWidth: 40 },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F5F5F7' },
});
