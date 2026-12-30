import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useVerMontos } from '@/hooks/useVerMontos';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import { CotizacionDetalleSheet } from '@/components/taller/CotizacionDetalleSheet';
import { AgendarCitaMinimalSheet } from '@/components/minimal/AgendarCitaMinimalSheet';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  EstadoPildora,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { DesgloseCotizacionMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL, MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { textoTotalCobradoAlCliente } from '@/utils/cotizacionPresentacion';
import { patenteSeguimiento } from '@/utils/seguimientoCotizacion';
import {
  agruparHistorialCotizaciones,
  contarHistorial,
  FILTROS_HISTORIAL,
  type FiltroHistorial,
  type ItemHistorial,
} from '@/utils/historialCotizacionesMinimal';
import { haptics } from '@/utils/haptics';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function animar() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}

export function HistorialCotizacionesMinimal() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const inter = useFuenteMinimal();
  const { esMecanicoEquipo } = useAuth();
  const verMontos = useVerMontos();
  const puedeVer = !esMecanicoEquipo;

  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState('');
  const [filtro, setFiltro] = useState<FiltroHistorial>('todas');
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const [desplegadaId, setDesplegadaId] = useState<number | null>(null);
  const [agendarCotizacion, setAgendarCotizacion] = useState<CotizacionCanal | null>(null);

  useEffect(() => {
    const h = setTimeout(() => setConsulta(busqueda.trim()), 300);
    return () => clearTimeout(h);
  }, [busqueda]);

  const query = useCotizacionesCanalTallerQuery(puedeVer, consulta);
  const cotizaciones = query.data ?? [];
  const cargando = query.isPending && query.data == null;

  const grupos = useMemo(
    () => agruparHistorialCotizaciones(cotizaciones, { filtro, busqueda }),
    [cotizaciones, filtro, busqueda],
  );
  const total = contarHistorial(grupos);
  const servidorYaFiltro = consulta.length > 0 && !query.isPlaceholderData;
  const gruposVisibles = useMemo(() => {
    if (!servidorYaFiltro || !busqueda.trim()) return grupos;
    // El servidor ya buscó: no se descartan coincidencias que solo él conoce.
    return agruparHistorialCotizaciones(cotizaciones, { filtro });
  }, [grupos, servidorYaFiltro, busqueda, cotizaciones, filtro]);
  const totalVisible = contarHistorial(gruposVisibles);

  const volver = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/perfil');
  }, []);

  const abrir = useCallback((id: number) => {
    haptics.ligero();
    setAbiertaId(id);
  }, []);

  const alternarDesglose = useCallback((id: number) => {
    haptics.seleccion();
    animar();
    setDesplegadaId((actual) => (actual === id ? null : id));
  }, []);

  const anchoMax = width >= 768 ? 720 : undefined;

  const renderItem = (item: ItemHistorial) => {
    const c = item.cotizacion;
    const patente = (c.vehiculo_patente || '').trim();
    const servicio = (c.servicio_nombre || '').trim();
    const pie = [item.fecha, item.cliente].filter(Boolean).join(' · ');
    const monto = verMontos ? textoTotalCobradoAlCliente(c) : '';
    const desplegada = desplegadaId === c.id;
    return (
      <View key={c.id} style={s.tarjeta} testID={'historial-item-' + c.id}>
        <View style={s.tarjetaFila}>
          <Pressable
            onPress={() => abrir(c.id)}
            style={({ pressed }) => [s.tarjetaCuerpo, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
            accessibilityLabel={[patente, servicio, item.estado, monto].filter(Boolean).join(', ')}
          >
            <View style={s.tarjetaTope}>
              {patente ? <PlacaPatente texto={patenteSeguimiento(patente)} /> : <View />}
              <EstadoPildora etiqueta={item.estado} tono={item.tono} />
            </View>
            <View style={s.tarjetaMedio}>
              <TextoMinimal peso="medio" size={16} numberOfLines={2} style={s.crece}>
                {servicio || 'Sin servicio indicado'}
              </TextoMinimal>
              {monto ? <TextoMinimal peso="semi" size={16}>{monto}</TextoMinimal> : null}
            </View>
            {pie ? <TextoMinimal size={13} color={MINIMAL.apagado}>{pie}</TextoMinimal> : null}
          </Pressable>
          {verMontos ? (
            <Pressable
              onPress={() => alternarDesglose(c.id)}
              style={s.desplegar}
              accessibilityRole="button"
              accessibilityLabel={desplegada ? 'Ocultar desglose' : 'Ver desglose'}
              accessibilityState={{ expanded: desplegada }}
              testID={'historial-desglose-toggle-' + c.id}
            >
              {desplegada
                ? <ChevronDown size={18} color={MINIMAL.apagado} strokeWidth={1.8} />
                : <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.8} />}
            </Pressable>
          ) : null}
        </View>
        {desplegada && verMontos ? (
          <View style={s.desglose}>
            <DesgloseCotizacionMinimal cotizacion={c} testID={'historial-desglose-' + c.id} />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <FuenteMinimalContext.Provider value={inter}>
      <View style={[s.pantalla, { paddingTop: insets.top }]} testID="historial-cotizaciones-minimal">
        <ScrollView
          contentContainerStyle={[s.contenido, { paddingBottom: insets.bottom + 40 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={puedeVer ? (
            <RefreshControl refreshing={query.isRefetching && !cargando} onRefresh={() => void query.refetch()} tintColor={MINIMAL.tenue} />
          ) : undefined}
        >
          <View style={[s.marco, anchoMax ? { maxWidth: anchoMax } : null]}>
            <View style={[s.barra, { justifyContent: 'flex-start' }]}>
              <Pressable onPress={volver} style={s.volver} accessibilityRole="button" accessibilityLabel="Volver" testID="historial-volver">
                <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
              </Pressable>
            </View>

            <TextoMinimal peso="semi" size={width >= 768 ? 40 : 36} style={s.titulo} accessibilityRole="header">
              Historial
            </TextoMinimal>

            {!puedeVer ? (
              <TextoMinimal size={15} color={MINIMAL.tenue} style={s.nota}>
                El historial de cotizaciones es del taller.
              </TextoMinimal>
            ) : (
              <>
                <TextoMinimal size={15} color={MINIMAL.tenue} style={s.subtitulo}>
                  Agrupadas por marca y modelo.
                </TextoMinimal>

                <View style={s.buscador}>
                  <Search size={18} color={MINIMAL.apagado} strokeWidth={1.8} />
                  <TextInput
                    value={busqueda}
                    onChangeText={setBusqueda}
                    placeholder="Buscar patente, marca o servicio"
                    placeholderTextColor={MINIMAL.apagado}
                    selectionColor={MINIMAL.tinta}
                    autoCapitalize="none"
                    autoCorrect={false}
                    accessibilityLabel="Buscar patente, marca o servicio"
                    testID="historial-buscar"
                    style={[
                      s.buscadorInput,
                      inter ? { fontFamily: MINIMAL_FUENTE.regular } : null,
                      Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
                    ]}
                  />
                  {busqueda ? (
                    <Pressable onPress={() => setBusqueda('')} style={s.limpiar} accessibilityRole="button" accessibilityLabel="Borrar búsqueda">
                      <X size={16} color={MINIMAL.tenue} strokeWidth={1.8} />
                    </Pressable>
                  ) : null}
                </View>

                <View style={s.filtros}>
                  {FILTROS_HISTORIAL.map((f) => {
                    const activo = filtro === f.value;
                    return (
                      <Pressable
                        key={f.value}
                        onPress={() => {
                          haptics.seleccion();
                          animar();
                          setFiltro(f.value);
                        }}
                        style={[s.filtro, activo && s.filtroActivo]}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: activo }}
                        accessibilityLabel={f.label}
                        testID={'historial-filtro-' + f.value}
                      >
                        <TextoMinimal peso={activo ? 'semi' : 'medio'} size={14} color={activo ? MINIMAL.sobreBlanco : MINIMAL.filtro} numberOfLines={1}>
                          {f.label}
                        </TextoMinimal>
                      </Pressable>
                    );
                  })}
                </View>

                {cargando ? (
                  <ActivityIndicator color={MINIMAL.tenue} style={s.cargando} />
                ) : query.isError && query.data == null ? (
                  <View style={s.vacio}>
                    <TextoMinimal size={15} color={MINIMAL.tenue}>No pudimos cargar el historial.</TextoMinimal>
                    <Pressable onPress={() => void query.refetch()} style={s.reintentar} accessibilityRole="button">
                      <TextoMinimal peso="medio" size={15}>Reintentar</TextoMinimal>
                    </Pressable>
                  </View>
                ) : totalVisible === 0 ? (
                  <TextoMinimal size={15} color={MINIMAL.tenue} style={s.vacioTexto} testID="historial-vacio">
                    {busqueda.trim() || filtro !== 'todas'
                      ? 'No hay cotizaciones que coincidan.'
                      : 'Todavía no hay cotizaciones.'}
                  </TextoMinimal>
                ) : (
                  gruposVisibles.map((g) => (
                    <View key={g.clave} style={s.grupo} testID={'historial-grupo-' + g.clave}>
                      <View style={s.grupoCabecera}>
                        <TextoMinimal peso="semi" size={17} style={s.crece} numberOfLines={1}>{g.titulo}</TextoMinimal>
                        <TextoMinimal size={13} color={MINIMAL.apagado}>
                          {g.items.length === 1 ? '1 cotización' : g.items.length + ' cotizaciones'}
                        </TextoMinimal>
                      </View>
                      {g.items.map(renderItem)}
                    </View>
                  ))
                )}
              </>
            )}
          </View>
        </ScrollView>

        <CotizacionDetalleSheet
          cotizacionId={abiertaId}
          oscuro
          onClose={() => setAbiertaId(null)}
          onAgendarCotizacion={(c) => {
            setAbiertaId(null);
            setAgendarCotizacion(c);
          }}
        />
        <AgendarCitaMinimalSheet
          visible={agendarCotizacion != null}
          cotizacion={agendarCotizacion}
          citaId={agendarCotizacion?.cita_personal_id ?? agendarCotizacion?.cita_origen_id ?? null}
          onClose={() => setAgendarCotizacion(null)}
          onAgendada={() => {
            void query.refetch();
          }}
          onAbrirAgendaCompleta={(cid) => router.push('/cita-agenda-personal/' + cid + '?agendar=1')}
        />
      </View>
    </FuenteMinimalContext.Provider>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  contenido: { paddingHorizontal: 20 },
  marco: { width: '100%', alignSelf: 'center' },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
  volver: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#17171A',
  },
  espacio: { width: 44, height: 44 },
  titulo: { marginTop: 8, letterSpacing: -0.8 },
  subtitulo: { marginTop: 8 },
  nota: { marginTop: 16 },
  buscador: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingLeft: 18,
    paddingRight: 6,
    borderRadius: 26,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  buscadorInput: { flex: 1, minHeight: 50, fontSize: 16, color: MINIMAL.tinta, paddingVertical: 0 },
  limpiar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  filtros: { flexDirection: 'row', gap: 6, paddingVertical: 16 },
  filtro: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: 6,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    backgroundColor: MINIMAL.chip,
  },
  filtroActivo: { backgroundColor: MINIMAL.blanco, borderColor: MINIMAL.blanco },
  cargando: { marginTop: 32 },
  vacio: { marginTop: 32, alignItems: 'center', gap: 12 },
  vacioTexto: { marginTop: 24, textAlign: 'center' },
  reintentar: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MINIMAL.elevado,
  },
  grupo: { marginTop: 12, marginBottom: 8, gap: 10 },
  grupoCabecera: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 },
  tarjeta: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    overflow: 'hidden',
  },
  tarjetaFila: { flexDirection: 'row', alignItems: 'stretch' },
  tarjetaCuerpo: { flex: 1, minWidth: 0, padding: 16, gap: 10 },
  tarjetaTope: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  tarjetaMedio: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  crece: { flex: 1, minWidth: 0 },
  desplegar: { width: 44, alignItems: 'center', justifyContent: 'center' },
  desglose: { paddingHorizontal: 16, paddingBottom: 12, borderTopWidth: 1, borderTopColor: MINIMAL.borde },
});
