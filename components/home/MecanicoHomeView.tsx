import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Bell, BookOpen, Calendar, ChevronRight } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ASIGNACIONES_MECANICO_QUERY_KEY } from '@/utils/invalidateAsignacionesMecanico';
import { useAsignacionesMecanicoRealtime } from '@/hooks/useAsignacionesMecanicoRealtime';
import { useAuth } from '@/context/AuthContext';
import { useAlerts } from '@/context/AlertsContext';
import { COLORS, TYPOGRAPHY } from '@/app/design-system/tokens';
import { SURFACE, SURFACE_ELEVATION, SURFACE_RADIUS } from '@/design-system/tokens/surface';
import { AnimatedPressable } from '@/design-system/motion/AnimatedPressable';
import { dedupeOrdenesPorIdYOferta, ordenesProveedorService, type Orden } from '@/services/ordenesProveedor';
import { agendaProveedorService } from '@/services/agendaProveedorService';
import { openCitaPersonalDetalle } from '@/utils/navigateProveedorDetalle';
import { haptics } from '@/utils/haptics';
import {
  cuandoCorto,
  resumirTrabajos,
  trabajoDeCita,
  trabajoDeOrden,
  type TrabajoAsignado,
} from '@/components/home/mecanico/modelo';

const MARCA = COLORS.institutional.primary;
const FF = TYPOGRAPHY.fontFamily;

async function fetchAsignacionesMecanico(): Promise<TrabajoAsignado[]> {
  const [activasRes, completadasRes, citasRes] = await Promise.all([
    ordenesProveedorService.obtenerActivas(),
    ordenesProveedorService.obtenerCompletadas(),
    agendaProveedorService.obtenerCitasActivas(),
  ]);
  if (!activasRes.success && !citasRes.success) throw new Error('No se pudieron cargar tus trabajos');

  const ordenes: Orden[] = [];
  if (activasRes.success && Array.isArray(activasRes.data)) ordenes.push(...activasRes.data);
  if (completadasRes.success && Array.isArray(completadasRes.data)) {
    ordenes.push(...completadasRes.data.slice(0, 10));
  }
  const items = dedupeOrdenesPorIdYOferta(ordenes).map(trabajoDeOrden);
  if (citasRes.success && Array.isArray(citasRes.data)) items.push(...citasRes.data.map(trabajoDeCita));
  return items;
}

export function MecanicoHomeView() {
  const { miembroId, usuario, estadoProveedor, obtenerNombreProveedor } = useAuth();
  const { alertasNoLeidas } = useAlerts();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  useAsignacionesMecanicoRealtime(miembroId);

  const { data: trabajos = [], isLoading, isError, refetch } = useQuery({
    queryKey: [ASIGNACIONES_MECANICO_QUERY_KEY, miembroId],
    queryFn: fetchAsignacionesMecanico,
    enabled: Boolean(miembroId),
    staleTime: 30_000,
  });

  useFocusEffect(useCallback(() => {
    void refetch();
  }, [refetch]));

  const resumen = useMemo(() => resumirTrabajos(trabajos), [trabajos]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const abrir = useCallback((t: TrabajoAsignado) => {
    haptics.ligero();
    if (t.origen.kind === 'cita') {
      openCitaPersonalDetalle(router, queryClient, t.origen.cita.id, t.origen.cita);
      return;
    }
    const { orden } = t.origen;
    router.push((orden.oferta_proveedor_id
      ? `/solicitud-detalle/${orden.oferta_proveedor_id}`
      : `/orden-detalle/${orden.id}`) as never);
  }, [queryClient]);

  const nombre = (estadoProveedor?.miembro_nombre
    || `${usuario?.first_name || ''} ${usuario?.last_name || ''}`.trim()
    || usuario?.username
    || 'Mecánico').split(' ')[0];
  const { actual, pendientes } = resumen;

  return (
    <ScrollView
      style={s.pantalla}
      contentContainerStyle={[s.contenido, { paddingTop: insets.top + 12 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={MARCA} />}
      showsVerticalScrollIndicator={false}
    >
      <View style={s.encabezado}>
        <View style={s.crece}>
          <Text style={s.hola} numberOfLines={1} accessibilityRole="header">Hola, {nombre}</Text>
          <Text style={s.menor} numberOfLines={2}>Mecánico del equipo · {obtenerNombreProveedor()}</Text>
        </View>
        <Pressable
          style={s.campana}
          onPress={() => router.push({ pathname: '/notificaciones', params: { desde: 'trabajos' } } as never)}
          accessibilityRole="button"
          accessibilityLabel="Notificaciones"
        >
          <Bell size={20} color={SURFACE.ink} />
          {alertasNoLeidas > 0 ? <View style={s.punto} /> : null}
        </Pressable>
      </View>

      <View style={s.kpis}>
        {([
          ['Asignados hoy', resumen.hoy],
          ['En curso', resumen.enCurso],
          ['Esta semana', resumen.semana],
        ] as const).map(([etiqueta, valor]) => (
          <View key={etiqueta} style={s.kpi} accessible accessibilityLabel={`${etiqueta}: ${valor}`}>
            <Text style={s.kpiValor}>{isLoading ? '–' : valor}</Text>
            <Text style={s.kpiEtiqueta}>{etiqueta}</Text>
          </View>
        ))}
      </View>

      {isLoading ? <ActivityIndicator color={MARCA} style={s.cargando} /> : null}
      {isError ? (
        <Pressable style={s.fila} onPress={() => void refetch()} accessibilityRole="button">
          <Text style={[s.cuerpo, s.crece]}>No pudimos cargar tus trabajos. Toca para reintentar.</Text>
        </Pressable>
      ) : null}

      {actual ? (
        <>
          <Text style={s.seccion} accessibilityRole="header">En curso</Text>
          <View style={s.tarjeta}>
            <Text style={s.insignia}>{actual.estado}</Text>
            <Text style={s.titulo}>{[actual.titulo, actual.vehiculo].filter(Boolean).join(' · ')}</Text>
            <View style={s.chips}>
              {actual.patente ? <Text style={s.chip}>{actual.patente}</Text> : null}
              <Text style={s.chip}>{actual.modalidad}</Text>
            </View>
            <AnimatedPressable
              style={s.boton}
              onPress={() => abrir(actual)}
              accessibilityRole="button"
              accessibilityLabel="Continuar servicio"
            >
              <Text style={s.botonTexto}>Continuar servicio</Text>
            </AnimatedPressable>
          </View>
        </>
      ) : null}

      <Text style={s.seccion} accessibilityRole="header">Mis servicios asignados</Text>
      {!isLoading && !isError && pendientes.length === 0 ? (
        <Text style={s.menor}>
          {actual ? 'No tienes más trabajos pendientes.' : 'Cuando el taller te asigne un trabajo, aparecerá aquí.'}
        </Text>
      ) : null}
      {pendientes.map((t) => (
        <AnimatedPressable
          key={t.key}
          style={s.fila}
          onPress={() => abrir(t)}
          accessibilityRole="button"
          accessibilityLabel={`${t.titulo}, ${t.estado}, ${cuandoCorto(t)}`}
        >
          <View style={s.crece}>
            <Text style={s.fuerte} numberOfLines={2}>{[t.titulo, t.vehiculo].filter(Boolean).join(' · ')}</Text>
            <Text style={s.menor} numberOfLines={1}>{t.estado} · {t.modalidad}</Text>
          </View>
          <Text style={s.fuerte}>{cuandoCorto(t)}</Text>
        </AnimatedPressable>
      ))}

      <Text style={s.seccion} accessibilityRole="header">Accesos</Text>
      {([
        ['Guías de reparación', 'Guías guardadas', '/guias-reparacion', BookOpen],
        ['Mi calendario', 'Citas y servicios asignados', '/(tabs)/calendario', Calendar],
      ] as const).map(([titulo, detalle, ruta, Icono]) => (
        <AnimatedPressable
          key={titulo}
          style={s.fila}
          onPress={() => router.push(ruta as never)}
          accessibilityRole="button"
          accessibilityLabel={titulo}
        >
          <View style={s.icono}><Icono size={18} color={MARCA} /></View>
          <View style={s.crece}>
            <Text style={s.fuerte}>{titulo}</Text>
            <Text style={s.menor}>{detalle}</Text>
          </View>
          <ChevronRight size={18} color={SURFACE.neutral} />
        </AnimatedPressable>
      ))}
    </ScrollView>
  );
}

const tarjeta = {
  backgroundColor: SURFACE.paper,
  borderRadius: SURFACE_RADIUS.card,
  borderWidth: 1,
  borderColor: SURFACE.border,
  ...SURFACE_ELEVATION,
};

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: SURFACE.canvas },
  contenido: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  crece: { flex: 1, minWidth: 0 },
  hola: { fontFamily: FF.sansSemiBold, fontSize: 22, color: SURFACE.ink },
  menor: { fontFamily: FF.sansRegular, fontSize: 13, color: SURFACE.neutral },
  cuerpo: { fontFamily: FF.sansRegular, fontSize: 15, color: SURFACE.ink },
  fuerte: { fontFamily: FF.sansSemiBold, fontSize: 15, color: SURFACE.ink },
  campana: { ...tarjeta, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  punto: { position: 'absolute', top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: MARCA },
  kpis: { flexDirection: 'row', gap: 8, marginTop: 4 },
  kpi: { ...tarjeta, flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  kpiValor: { fontFamily: FF.sansSemiBold, fontSize: 22, color: SURFACE.ink },
  kpiEtiqueta: { fontFamily: FF.sansRegular, fontSize: 12, color: SURFACE.neutral, textAlign: 'center' },
  cargando: { marginVertical: 24 },
  seccion: { fontFamily: FF.sansSemiBold, fontSize: 16, color: SURFACE.ink, marginTop: 8 },
  tarjeta: { ...tarjeta, padding: 16, gap: 10 },
  insignia: {
    alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
    backgroundColor: SURFACE.brandSoft, color: MARCA, fontFamily: FF.sansSemiBold, fontSize: 12,
  },
  titulo: { fontFamily: FF.sansSemiBold, fontSize: 17, color: SURFACE.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
    backgroundColor: SURFACE.soft, color: SURFACE.ink, fontFamily: FF.sansMedium, fontSize: 12,
  },
  boton: {
    minHeight: 48, borderRadius: 999, backgroundColor: MARCA, alignItems: 'center', justifyContent: 'center',
  },
  botonTexto: { fontFamily: FF.sansSemiBold, fontSize: 16, color: '#FFFFFF' },
  fila: { ...tarjeta, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  icono: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: SURFACE.brandSoft,
    alignItems: 'center', justifyContent: 'center',
  },
});
