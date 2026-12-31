import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ASIGNACIONES_MECANICO_QUERY_KEY } from '@/utils/invalidateAsignacionesMecanico';
import { useAsignacionesMecanicoRealtime } from '@/hooks/useAsignacionesMecanicoRealtime';
import { useAuth } from '@/context/AuthContext';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_ESTADO } from '@/components/minimal/tokens';
import { CampanaNotificacionesV7 } from '@/components/v7/CampanaNotificacionesV7';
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
  const [filtro, setFiltro] = useState<'todos' | 'curso' | 'pendientes'>('todos');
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
  const vigentes = trabajos.filter((t) => t.estado !== 'Cancelado' && !t.terminado);
  const enTrabajo = vigentes.filter((t) => t.enCurso);
  const porHacer = vigentes.filter((t) => !t.enCurso);
  const lista = filtro === 'curso' ? enTrabajo : filtro === 'pendientes' ? porHacer : [...enTrabajo, ...porHacer];
  const nombreTaller = obtenerNombreProveedor();
  const tono = (t: TrabajoAsignado) => (t.enCurso ? MINIMAL_ESTADO.enviada : MINIMAL_ESTADO.borrador);

  const tarjeta = (t: TrabajoAsignado) => (
    <Pressable
      key={t.key}
      style={({ pressed }) => [s.tarjeta, pressed && { opacity: 0.75 }]}
      onPress={() => abrir(t)}
      accessibilityRole="button"
      accessibilityLabel={`${t.patente ? t.patente + ', ' : ''}${t.vehiculo || t.titulo}, ${t.estado}`}
      testID={`v7-trabajo-${t.key}`}
    >
      <View style={s.tarjetaTope}>
        {t.patente ? (
          <View style={s.placa}><TextoMinimal peso="semi" size={13} style={{ letterSpacing: 1 }}>{t.patente}</TextoMinimal></View>
        ) : <View />}
        <View style={[s.estado, { backgroundColor: tono(t).fondo }]}>
          <View style={[s.punto, { backgroundColor: tono(t).texto }]} />
          <TextoMinimal peso="medio" size={13} color={tono(t).texto}>{t.enCurso ? 'En trabajo' : t.estado}</TextoMinimal>
        </View>
      </View>
      <TextoMinimal peso="semi" size={19} style={{ marginTop: 10 }} numberOfLines={2}>{t.vehiculo || t.titulo}</TextoMinimal>
      <TextoMinimal size={15} color={MINIMAL.tenue} style={{ marginTop: 2 }} numberOfLines={2}>
        {[t.vehiculo ? t.titulo : '', t.modalidad, cuandoCorto(t)].filter(Boolean).join(' · ')}
      </TextoMinimal>
    </Pressable>
  );

  return (
    <View style={s.pantalla}>
      <ScrollView
        style={s.pantalla}
        contentContainerStyle={[s.contenido, { paddingTop: insets.top + 12 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={MINIMAL.tinta} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.encabezado}>
          <View style={s.crece}>
            <TextoMinimal peso="semi" size={34} accessibilityRole="header" testID="v7-mis-trabajos-titulo">Mis trabajos</TextoMinimal>
            <TextoMinimal size={15} color={MINIMAL.tenue} numberOfLines={1} style={{ marginTop: 2 }}>
              {[nombre, nombreTaller ? (/taller/i.test(nombreTaller) ? nombreTaller : `Taller ${nombreTaller}`) : ''].filter(Boolean).join(' · ')}
            </TextoMinimal>
          </View>
          <CampanaNotificacionesV7 desde="trabajos" />
        </View>

        <View style={s.filtros} accessibilityRole="tablist">
          {([
            ['todos', `Todos · ${vigentes.length}`],
            ['curso', 'En trabajo'],
            ['pendientes', 'Pendientes'],
          ] as const).map(([clave, etiqueta]) => {
            const activo = filtro === clave;
            return (
              <Pressable
                key={clave}
                onPress={() => setFiltro(clave)}
                style={[s.filtro, activo && s.filtroActivo]}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                accessibilityLabel={etiqueta}
                testID={`v7-trabajos-filtro-${clave}`}
              >
                <TextoMinimal peso="medio" size={15} color={activo ? MINIMAL.sobreBlanco : MINIMAL.tintaSuave}>{etiqueta}</TextoMinimal>
              </Pressable>
            );
          })}
        </View>

        {isLoading ? <ActivityIndicator color={MINIMAL.tinta} style={s.cargando} /> : null}
        {isError ? (
          <Pressable style={s.tarjeta} onPress={() => void refetch()} accessibilityRole="button" accessibilityLabel="Reintentar cargar tus trabajos">
            <TextoMinimal size={15}>No pudimos cargar tus trabajos. Toca para reintentar.</TextoMinimal>
          </Pressable>
        ) : null}

        {!isLoading && !isError && lista.length === 0 ? (
          <TextoMinimal size={15} color={MINIMAL.tenue} style={{ marginTop: 8 }}>
            {filtro === 'todos'
              ? 'Cuando el taller te asigne un trabajo, aparecerá aquí.'
              : filtro === 'curso' ? 'No tienes trabajos en curso.' : 'No tienes trabajos pendientes.'}
          </TextoMinimal>
        ) : null}
        {lista.map(tarjeta)}

        <TextoMinimal size={14} color={MINIMAL.apagado} style={{ marginTop: 4 }}>Ves solo los trabajos que te asignó el taller.</TextoMinimal>
      </ScrollView>

      {actual ? (
        <View style={s.continuarWrap} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [s.continuar, pressed && { opacity: 0.85 }]}
            onPress={() => abrir(actual)}
            accessibilityRole="button"
            accessibilityLabel="Continuar trabajo actual"
            testID="v7-continuar-trabajo"
          >
            <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>Continuar trabajo actual</TextoMinimal>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  contenido: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 96, gap: 12 },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  crece: { flex: 1, minWidth: 0 },
  filtros: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  filtro: {
    minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center',
    backgroundColor: MINIMAL.tarjeta, borderWidth: 1, borderColor: MINIMAL.bordeChip,
  },
  filtroActivo: { backgroundColor: MINIMAL.blanco, borderColor: MINIMAL.blanco },
  cargando: { marginVertical: 24 },
  tarjeta: {
    padding: 16, borderRadius: 22, backgroundColor: MINIMAL.tarjeta,
    borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde,
  },
  tarjetaTope: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  placa: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
    borderWidth: 1, borderColor: MINIMAL.bordePlaca, backgroundColor: MINIMAL.chip,
  },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  punto: { width: 6, height: 6, borderRadius: 3 },
  continuarWrap: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 10, backgroundColor: MINIMAL.fondo },
  continuar: {
    minHeight: 56, borderRadius: 28, backgroundColor: MINIMAL.blanco, alignItems: 'center', justifyContent: 'center',
    width: '100%', maxWidth: 600, alignSelf: 'center',
  },
});
