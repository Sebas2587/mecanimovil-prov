import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Archive,
  CalendarCheck,
  ChevronRight,
  Eye,
  FileEdit,
  MoreHorizontal,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { InstitutionalText } from '@/design-system/components/InstitutionalText';
import {
  COLORS,
  SPACING,
  SURFACE,
  SURFACE_ELEVATION,
  SURFACE_RADIUS,
  TYPOGRAPHY,
} from '@/app/design-system/tokens';
import { ICON_STROKE_WIDTH } from '@/design-system/iconography';
import { useQueryClient } from '@tanstack/react-query';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import { PIPELINE_COMERCIAL_QUERY_KEY } from '@/hooks/usePipelineComercialQuery';
import { useTallerShell } from '@/components/navigation/TallerShellContext';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { CotizacionDetalleSheet } from '@/components/taller/CotizacionDetalleSheet';
import { CotizacionEstadoBadge } from '@/components/taller/CotizacionEstadoBadge';
import { ANCHO_ACCION, FilaDeslizable } from '@/components/home/hoy21/FilaDeslizable';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { showAlert, showConfirm } from '@/utils/platformAlert';
import { limpiarVistaTaller, ocultarFichaTaller } from '@/services/vistaTallerService';
import {
  estadoCotizacionVista,
  etiquetaEstadoCotizacion,
  fechaCortaCotizacion,
  textoTotalCobradoAlCliente,
  type EstadoCotizacionVista,
} from '@/utils/cotizacionPresentacion';
import { lecturaTotalServidor } from '@/utils/totalesCotizacion';
import { esCotizacionDePrueba } from '@/utils/filtroCotizacionPrueba';
import { coincideBusquedaCotizacion } from '@/utils/busquedaCotizacion';
import { esperaRevisionTaller, resumenRevisionTaller } from '@/utils/decisionCotizador';
import { pendientesPrecioCotizacion } from '@/components/cotizacion/repuestoCerteza';
import {
  pedirConfirmacionEliminarCotizacion,
  puedeEliminarCotizacion,
} from '@/utils/eliminarCotizacionTaller';
import { haptics } from '@/utils/haptics';
import cotizacionCanalService from '@/services/cotizacionCanalService';

const I = COLORS.institutional;
const FF = TYPOGRAPHY.fontFamily;

type Filtro = 'todas' | 'revision' | EstadoCotizacionVista;

const FILTROS: { value: Filtro; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'revision', label: 'Por revisar' },
  { value: 'borrador', label: 'Borradores' },
  { value: 'enviada', label: 'Enviadas' },
  { value: 'aceptada', label: 'Aceptadas' },
  { value: 'agendada', label: 'En agenda' },
  { value: 'entregada', label: 'Terminadas' },
  { value: 'rechazada', label: 'Rechazadas' },
];

type Props = {
  estadoInicial?: string | null;
};

export function CotizacionesVista({ estadoInicial }: Props) {
  const insets = useSafeAreaInsets();
  const { ocupaTope, accionFlotante } = useTallerShell();
  const { width } = useWindowDimensions();
  const ancha = width >= 768;
  const columnas = width >= 1100 ? 3 : width >= 768 ? 2 : 1;

  const [filtro, setFiltro] = useState<Filtro>(filtroInicial(estadoInicial));
  useEffect(() => {
    setFiltro(filtroInicial(estadoInicial));
  }, [estadoInicial]);

  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState('');
  const [ocultarPruebas, setOcultarPruebas] = useState(true);
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const [mostrarTipSwipe, setMostrarTipSwipe] = useState(true);

  useEffect(() => {
    const handle = setTimeout(() => setConsulta(busqueda.trim()), 300);
    return () => clearTimeout(handle);
  }, [busqueda]);

  const query = useCotizacionesCanalTallerQuery(true, consulta);
  const queryClient = useQueryClient();
  const cotizaciones = query.data ?? [];
  const cargandoLista = query.isPending && query.data == null;
  const pruebas = cotizaciones.filter((c) => esCotizacionDePrueba(c));
  const baseLista = ocultarPruebas
    ? cotizaciones.filter((c) => !esCotizacionDePrueba(c))
    : cotizaciones;

  const conteos = useMemo(() => {
    const base: Record<Filtro, number> = {
      todas: baseLista.length,
      revision: 0,
      borrador: 0,
      enviada: 0,
      aceptada: 0,
      agendada: 0,
      entregada: 0,
      rechazada: 0,
    };
    for (const cotizacion of baseLista) {
      const estado = estadoCotizacionVista(cotizacion);
      base[estado] = (base[estado] ?? 0) + 1;
      if (estado === 'borrador' || esperaRevisionTaller(cotizacion)) {
        base.revision += 1;
      }
    }
    return base;
  }, [baseLista]);

  const servidorYaFiltro = consulta.length > 0 && busqueda.trim().length > 0 && !query.isPlaceholderData;
  const visibles = useMemo(() => {
    return baseLista.filter((cotizacion) => {
      if (filtro === 'revision') {
        const esRev = estadoCotizacionVista(cotizacion) === 'borrador' || esperaRevisionTaller(cotizacion);
        return esRev && (servidorYaFiltro || coincideBusquedaCotizacion(cotizacion, busqueda));
      }
      if (filtro !== 'todas' && estadoCotizacionVista(cotizacion) !== filtro) return false;
      if (servidorYaFiltro) return true;
      return coincideBusquedaCotizacion(cotizacion, busqueda);
    });
  }, [baseLista, busqueda, filtro, servidorYaFiltro]);

  const sumaEstados = useCallback(
    (estados: EstadoCotizacionVista[]) => {
      const buscados = new Set(estados);
      return baseLista
        .filter((c) => buscados.has(estadoCotizacionVista(c)))
        .reduce(
          (acc, c) => {
            const lectura = lecturaTotalServidor(c);
            if (lectura.total == null) return { ...acc, incompletos: acc.incompletos + 1 };
            return { ...acc, total: acc.total + lectura.total };
          },
          { total: 0, incompletos: 0 },
        );
    },
    [baseLista],
  );

  const esperando = useMemo(() => sumaEstados(['enviada']), [sumaEstados]);
  const aceptado = useMemo(() => sumaEstados(['aceptada', 'agendada', 'entregada']), [sumaEstados]);

  // Índice de la primera tarjeta accionable para respetar la regla de máximo 1 CTA primario magenta por vista
  const primerAccionableId = useMemo(() => {
    const primera = visibles.find((c) => {
      const est = estadoCotizacionVista(c);
      return est === 'borrador' || est === 'aceptada';
    });
    return primera?.id ?? null;
  }, [visibles]);

  const seleccionarFiltro = useCallback((valor: Filtro) => {
    haptics.seleccion();
    setFiltro(valor);
  }, []);

  const tocarKpi = useCallback((valor: Filtro) => {
    haptics.ligero();
    setFiltro((actual) => (actual === valor ? 'todas' : valor));
  }, []);

  const abrirSheet = useCallback((id: number) => {
    haptics.ligero();
    setAbiertaId(id);
  }, []);

  const abrirDocumento = useCallback((id: number) => {
    haptics.ligero();
    router.push(`/cotizacion-canal/${id}`);
  }, []);

  const agendar = useCallback((cotizacion: CotizacionCanal) => {
    haptics.medio();
    const citaId = cotizacion.cita_personal_id || cotizacion.cita_origen_id;
    if (citaId) {
      router.push(`/cita-agenda-personal/${citaId}`);
      return;
    }
    router.push(`/cotizacion-canal/${cotizacion.id}`);
  }, []);

  const cerrarSheet = useCallback(() => setAbiertaId(null), []);
  const limpiarBusqueda = useCallback(() => {
    haptics.seleccion();
    setBusqueda('');
  }, []);

  const puedeLimpiarLista = filtro === 'rechazada' || filtro === 'entregada';
  const limpiarLista = useCallback(() => {
    if (!puedeLimpiarLista) return;
    const ambito = filtro === 'rechazada' ? 'cotizaciones_rechazadas' : 'cotizaciones_terminadas';
    const titulo = filtro === 'rechazada' ? 'Limpiar rechazadas' : 'Limpiar terminadas';
    const mensaje = filtro === 'rechazada'
      ? 'Salen de Cotizaciones. El chat y lo que el agente ya aprendió se conservan.'
      : 'Salen de la lista del día. Si el auto vuelve, el historial de la patente sigue disponible.';
    showConfirm(titulo, mensaje, {
      confirmText: 'Quitar de la lista',
      onConfirm: async () => {
        try {
          const ocultos = await limpiarVistaTaller(ambito);
          await query.refetch();
          await queryClient.invalidateQueries({ queryKey: [PIPELINE_COMERCIAL_QUERY_KEY] });
          haptics.exito();
          showAlert(
            'Lista al día',
            ocultos > 0 ? `Quitamos ${ocultos} de la lista.` : 'No había fichas para quitar.',
          );
        } catch {
          showAlert('No se pudo limpiar', 'Intenta de nuevo.');
        }
      },
    });
  }, [filtro, puedeLimpiarLista, query, queryClient]);

  const quitarCotizacion = useCallback((cotizacion: CotizacionCanal) => {
    showConfirm(
      'Quitar de la lista',
      'Sale de Cotizaciones. El trabajo queda en el historial de la patente.',
      {
        confirmText: 'Quitar',
        onConfirm: async () => {
          try {
            await ocultarFichaTaller('cotizacion', cotizacion.id);
            await query.refetch();
            await queryClient.invalidateQueries({ queryKey: [PIPELINE_COMERCIAL_QUERY_KEY] });
            haptics.exito();
          } catch {
            showAlert('No se pudo quitar', 'Solo se pueden quitar rechazadas o terminadas.');
          }
        },
      },
    );
  }, [query, queryClient]);

  const eliminarCotizacion = useCallback((cotizacion: CotizacionCanal) => {
    pedirConfirmacionEliminarCotizacion(async () => {
      await cotizacionCanalService.eliminar(cotizacion.id);
      await query.refetch();
      await queryClient.invalidateQueries({ queryKey: [PIPELINE_COMERCIAL_QUERY_KEY] });
      setAbiertaId((actual) => (actual === cotizacion.id ? null : actual));
      haptics.exito();
    });
  }, [query, queryClient]);

  const cabecera = (
    <View style={[styles.topWrap, ancha && styles.topWrapAncha]}>
      {/* KPI mini-cards clicables (gramática 2.1 Hoy) */}
      <View style={styles.kpiRow} testID="cotizaciones-kpi-row">
        <KpiMiniCard
          valor={cargandoLista ? '–' : String(conteos.revision)}
          etiqueta="Por revisar"
          activo={filtro === 'revision'}
          onPress={() => tocarKpi('revision')}
        />
        <KpiMiniCard
          valor={cargandoLista ? '–' : String(conteos.enviada)}
          etiqueta="Esperando"
          sub={!cargandoLista && esperando.total > 0 ? formatearMontoCLP(esperando.total) : undefined}
          activo={filtro === 'enviada'}
          onPress={() => tocarKpi('enviada')}
        />
        <KpiMiniCard
          valor={cargandoLista ? '–' : String(conteos.aceptada + conteos.agendada)}
          etiqueta="Aceptadas"
          sub={!cargandoLista && aceptado.total > 0 ? formatearMontoCLP(aceptado.total) : undefined}
          activo={filtro === 'aceptada'}
          onPress={() => tocarKpi('aceptada')}
        />
      </View>

      {/* Buscador limpio pill (>= 44px, input >= 16px) */}
      <View style={styles.buscador}>
        <Search size={18} color={SURFACE.neutral} strokeWidth={ICON_STROKE_WIDTH} />
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Cliente, patente, marca o modelo"
          placeholderTextColor={SURFACE.neutral}
          style={styles.input}
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Buscar cotizaciones"
        />
        {busqueda ? (
          <Pressable
            onPress={limpiarBusqueda}
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Limpiar búsqueda"
          >
            <X size={16} color={SURFACE.ink} strokeWidth={ICON_STROKE_WIDTH} />
          </Pressable>
        ) : null}
      </View>

      {/* Riel horizontal segmentado con scroll (nunca apilado) */}
      <View style={styles.railOuter}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
        >
          {FILTROS.map((item) => {
            const activo = filtro === item.value;
            const conteo = cargandoLista ? null : conteos[item.value];
            return (
              <Pressable
                key={item.value}
                onPress={() => seleccionarFiltro(item.value)}
                style={[styles.railTab, activo && styles.railTabActivo]}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
                testID={`filtro-cotizacion-${item.value}`}
              >
                <InstitutionalText
                  role="captionBold"
                  style={[styles.railLabel, activo && styles.railLabelActivo]}
                >
                  {conteo == null ? item.label : `${item.label} ${conteo}`}
                </InstitutionalText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Sugerencia de gesto swipe en móvil (descartable) */}
      {!ancha && mostrarTipSwipe && visibles.length > 0 ? (
        <View style={styles.swipeHint} testID="cotizaciones-swipe-hint">
          <InstitutionalText role="caption" style={styles.swipeHintText}>
            Desliza ← en una tarjeta para acciones rápidas
          </InstitutionalText>
          <Pressable
            onPress={() => {
              haptics.seleccion();
              setMostrarTipSwipe(false);
            }}
            style={styles.swipeHintClose}
            accessibilityRole="button"
            accessibilityLabel="Ocultar sugerencia de gesto"
          >
            <X size={14} color="#C4155F" />
          </Pressable>
        </View>
      ) : null}

      {/* Mensajes auxiliares */}
      {query.isError ? (
        <InstitutionalText role="caption" color="body">
          No se pudieron cargar las cotizaciones. Desliza hacia abajo para reintentar.
        </InstitutionalText>
      ) : null}

      {!cargandoLista && (pruebas.length > 0 || (puedeLimpiarLista && visibles.length > 0)) ? (
        <View style={styles.auxRow}>
          {pruebas.length > 0 ? (
            <Pressable
              onPress={() => setOcultarPruebas((actual) => !actual)}
              style={styles.auxLink}
              accessibilityRole="button"
            >
              <InstitutionalText role="captionBold" color="muted">
                {ocultarPruebas
                  ? `${pruebas.length === 1 ? '1 prueba oculta' : `${pruebas.length} pruebas ocultas`} · Ver`
                  : 'Ocultar pruebas'}
              </InstitutionalText>
            </Pressable>
          ) : null}
          {puedeLimpiarLista && visibles.length > 0 ? (
            <Pressable
              onPress={limpiarLista}
              style={styles.auxLink}
              accessibilityRole="button"
            >
              <InstitutionalText role="captionBold" color="primary">
                Limpiar lista
              </InstitutionalText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: ocupaTope ? SPACING.fixed.sm : insets.top }]}>
      <FlatList
        key={columnas}
        data={visibles}
        keyExtractor={(item) => String(item.id)}
        numColumns={columnas}
        columnWrapperStyle={columnas > 1 ? styles.gridRow : undefined}
        contentContainerStyle={[
          styles.lista,
          ancha && styles.listaAncha,
          { paddingBottom: accionFlotante ? 150 : 120 },
        ]}
        ListHeaderComponent={cabecera}
        refreshControl={(
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={I.primary}
          />
        )}
        ListEmptyComponent={(
          <View style={styles.vacio}>
            <InstitutionalText role="bodyBold">
              {cargandoLista ? 'Cargando cotizaciones…' : 'Sin cotizaciones en esta vista'}
            </InstitutionalText>
            <InstitutionalText role="caption" color="muted" style={styles.vacioSub}>
              {busqueda.trim()
                ? 'Prueba con otra patente, marca o nombre de cliente.'
                : 'Cuando crees o recibas una cotización aparecerá aquí.'}
            </InstitutionalText>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={columnas > 1 ? [styles.gridCell, { maxWidth: `${100 / columnas}%` }] : styles.mobileCell}>
            <CotizacionTarjeta
              cotizacion={item}
              esPrimaria={item.id === primerAccionableId}
              usarSwipe={!ancha}
              onAbrirDetalle={abrirSheet}
              onAbrirDocumento={abrirDocumento}
              onAgendar={agendar}
              onQuitar={quitarCotizacion}
              onEliminar={eliminarCotizacion}
            />
          </View>
        )}
      />

      <CotizacionDetalleSheet cotizacionId={abiertaId} onClose={cerrarSheet} />
    </View>
  );
}

function filtroInicial(value: string | null | undefined): Filtro {
  if (
    value === 'revision'
    || value === 'borrador'
    || value === 'enviada'
    || value === 'aceptada'
    || value === 'agendada'
    || value === 'entregada'
    || value === 'rechazada'
  ) {
    return value;
  }
  return 'todas';
}

const KpiMiniCard = memo(function KpiMiniCard({
  valor,
  etiqueta,
  sub,
  activo,
  onPress,
}: {
  valor: string;
  etiqueta: string;
  sub?: string;
  activo: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.kpiCard, activo && styles.kpiCardActivo]}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      accessibilityLabel={`${etiqueta}: ${valor}`}
    >
      <View style={styles.kpiTop}>
        <InstitutionalText role="h4" style={styles.kpiValor}>
          {valor}
        </InstitutionalText>
        <ChevronRight size={14} color={activo ? I.primary : SURFACE.neutral} />
      </View>
      <InstitutionalText role="caption" color={activo ? 'primary' : 'muted'} numberOfLines={1}>
        {etiqueta}
      </InstitutionalText>
      {sub ? (
        <InstitutionalText role="caption" color="muted" numberOfLines={1} style={styles.kpiSub}>
          {sub}
        </InstitutionalText>
      ) : null}
    </Pressable>
  );
});

const CotizacionTarjeta = memo(function CotizacionTarjeta({
  cotizacion,
  esPrimaria,
  usarSwipe,
  onAbrirDetalle,
  onAbrirDocumento,
  onAgendar,
  onQuitar,
  onEliminar,
}: {
  cotizacion: CotizacionCanal;
  esPrimaria: boolean;
  usarSwipe: boolean;
  onAbrirDetalle: (id: number) => void;
  onAbrirDocumento: (id: number) => void;
  onAgendar: (cotizacion: CotizacionCanal) => void;
  onQuitar: (cotizacion: CotizacionCanal) => void;
  onEliminar: (cotizacion: CotizacionCanal) => void;
}) {
  const estado = estadoCotizacionVista(cotizacion);
  const etiqueta = etiquetaEstadoCotizacion(cotizacion);
  const revision = resumenRevisionTaller(cotizacion);
  const pendientesPrecio = pendientesPrecioCotizacion(cotizacion).length;
  const vehiculo = [
    cotizacion.vehiculo_marca,
    cotizacion.vehiculo_modelo,
  ].filter(Boolean).join(' ');
  const fecha = fechaCortaCotizacion(
    cotizacion.enviada_en || cotizacion.creado_en || cotizacion.actualizado_en,
  );
  const cliente = cotizacion.cliente_nombre?.trim() || 'Cliente';
  const servicio = cotizacion.servicio_nombre?.trim() || 'Servicio mecánico';
  const totalTexto = textoTotalCobradoAlCliente(cotizacion);
  const metaLinea = [vehiculo, cotizacion.vehiculo_patente, cliente].filter(Boolean).join(' · ');

  const puedeBorrar = estado === 'borrador' && puedeEliminarCotizacion(cotizacion);
  const puedeQuitar = estado === 'rechazada' || estado === 'entregada';

  const accionPrincipal = useMemo(() => {
    if (estado === 'borrador') {
      return {
        label: pendientesPrecio > 0 ? 'Revisar y fijar' : 'Revisar y enviar',
        onPress: () => onAbrirDocumento(cotizacion.id),
      };
    }
    if (estado === 'aceptada') {
      return {
        label: 'Agendar visita',
        onPress: () => onAgendar(cotizacion),
      };
    }
    return null;
  }, [cotizacion, estado, onAbrirDocumento, onAgendar, pendientesPrecio]);

  const cardInner = (
    <Pressable
      onPress={() => onAbrirDocumento(cotizacion.id)}
      onLongPress={() => {
        haptics.medio();
        onAbrirDetalle(cotizacion.id);
      }}
      style={({ pressed }) => [styles.cardInner, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Cotización ${servicio} para ${cliente}, ${totalTexto}`}
      testID={`cotizacion-card-${cotizacion.id}`}
    >
      {/* Fila 1: Estado + Fecha */}
      <View style={styles.cardRow}>
        <CotizacionEstadoBadge estado={estado} label={etiqueta} />
        <InstitutionalText role="caption" color="muted">
          {cotizacion.numero_publico ? `${cotizacion.numero_publico} · ${fecha}` : fecha}
        </InstitutionalText>
      </View>

      {/* Fila 2: Servicio + Monto */}
      <View style={styles.cardRow}>
        <InstitutionalText role="bodyBold" numberOfLines={1} style={styles.servicio}>
          {servicio}
        </InstitutionalText>
        <InstitutionalText role="bodyBold" style={styles.monto}>
          {totalTexto}
        </InstitutionalText>
      </View>

      {/* Fila 3: Vehículo · Patente · Cliente */}
      <InstitutionalText role="caption" color="muted" numberOfLines={1}>
        {metaLinea}
      </InstitutionalText>

      {/* Aviso puntual si falta decidir o fijar precios */}
      {pendientesPrecio > 0 && estado === 'borrador' ? (
        <View style={styles.avisoPill}>
          <View style={styles.avisoDot} />
          <InstitutionalText role="captionBold" style={styles.avisoText}>
            {pendientesPrecio === 1 ? '1 precio sin fijar' : `${pendientesPrecio} precios sin fijar`}
          </InstitutionalText>
        </View>
      ) : revision.espera ? (
        <View style={styles.avisoPill}>
          <View style={styles.avisoDot} />
          <InstitutionalText role="captionBold" style={styles.avisoText} numberOfLines={1}>
            {revision.dudas > 0
              ? `${revision.dudas === 1 ? '1 aviso por confirmar' : `${revision.dudas} avisos por confirmar`}`
              : `${revision.sugerencias === 1 ? '1 sugerencia por decidir' : `${revision.sugerencias} sugerencias por decidir`}`}
          </InstitutionalText>
        </View>
      ) : null}

      {/* Fila de acción + botón ··· (toque guiado) */}
      <View style={styles.cardActions}>
        {accionPrincipal ? (
          <Pressable
            onPress={accionPrincipal.onPress}
            style={[
              styles.cardCta,
              esPrimaria ? styles.cardCtaPrimary : styles.cardCtaDark,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${accionPrincipal.label} — ${cliente}`}
          >
            <InstitutionalText role="captionBold" color="onPrimary">
              {accionPrincipal.label}
            </InstitutionalText>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => onAbrirDocumento(cotizacion.id)}
            style={styles.cardCtaSoft}
            accessibilityRole="button"
            accessibilityLabel={`Ver cotización de ${cliente}`}
          >
            <InstitutionalText role="captionBold" color="ink">
              Ver cotización
            </InstitutionalText>
          </Pressable>
        )}
        <Pressable
          onPress={() => onAbrirDetalle(cotizacion.id)}
          style={styles.moreBtn}
          accessibilityRole="button"
          accessibilityLabel={`Más acciones para ${cliente}`}
          testID={`cotizacion-more-${cotizacion.id}`}
        >
          <MoreHorizontal size={18} color={SURFACE.ink} />
        </Pressable>
      </View>
    </Pressable>
  );

  if (!usarSwipe) {
    return <View style={styles.cardFrame}>{cardInner}</View>;
  }

  const anchoSwipe = ANCHO_ACCION * 2;
  return (
    <FilaDeslizable
      anchoAcciones={anchoSwipe}
      acciones={(cerrar) => (
        <>
          <Pressable
            onPress={() => {
              cerrar();
              if (estado === 'aceptada') onAgendar(cotizacion);
              else onAbrirDocumento(cotizacion.id);
            }}
            style={[styles.swipeBtn, styles.swipeBtnDark]}
            accessibilityRole="button"
            accessibilityLabel={estado === 'aceptada' ? 'Agendar' : 'Abrir'}
          >
            {estado === 'aceptada' ? (
              <CalendarCheck size={18} color="#FFFFFF" />
            ) : estado === 'borrador' ? (
              <FileEdit size={18} color="#FFFFFF" />
            ) : (
              <Eye size={18} color="#FFFFFF" />
            )}
            <InstitutionalText role="captionBold" color="onPrimary">
              {estado === 'aceptada' ? 'Agendar' : estado === 'borrador' ? 'Revisar' : 'Abrir'}
            </InstitutionalText>
          </Pressable>
          <Pressable
            onPress={() => {
              cerrar();
              if (puedeBorrar) onEliminar(cotizacion);
              else if (puedeQuitar) onQuitar(cotizacion);
              else onAbrirDetalle(cotizacion.id);
            }}
            style={[
              styles.swipeBtn,
              puedeBorrar ? styles.swipeBtnDanger : styles.swipeBtnSlate,
            ]}
            accessibilityRole="button"
            accessibilityLabel={puedeBorrar ? 'Eliminar' : puedeQuitar ? 'Quitar' : 'Resumen'}
          >
            {puedeBorrar ? (
              <Trash2 size={18} color="#FFFFFF" />
            ) : puedeQuitar ? (
              <Archive size={18} color="#FFFFFF" />
            ) : (
              <MoreHorizontal size={18} color="#FFFFFF" />
            )}
            <InstitutionalText role="captionBold" color="onPrimary">
              {puedeBorrar ? 'Eliminar' : puedeQuitar ? 'Quitar' : 'Opciones'}
            </InstitutionalText>
          </Pressable>
        </>
      )}
    >
      {cardInner}
    </FilaDeslizable>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SURFACE.canvas,
  },
  topWrap: {
    gap: SPACING.fixed.sm,
    marginBottom: SPACING.fixed.md,
  },
  topWrapAncha: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
  },
  kpiRow: {
    flexDirection: 'row',
    gap: SPACING.fixed.xs,
  },
  kpiCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 72,
    backgroundColor: SURFACE.paper,
    borderRadius: SURFACE_RADIUS.card,
    borderWidth: 1,
    borderColor: SURFACE.border,
    paddingHorizontal: SPACING.fixed.sm,
    paddingVertical: SPACING.fixed.sm,
    justifyContent: 'center',
    ...SURFACE_ELEVATION,
  },
  kpiCardActivo: {
    borderColor: I.primary,
    backgroundColor: SURFACE.brandSoft,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  kpiValor: {
    fontVariant: ['tabular-nums'],
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE.paper,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: SURFACE.border,
    paddingLeft: SPACING.fixed.md,
    paddingRight: SPACING.fixed.xs,
    minHeight: 48,
    gap: SPACING.fixed.xs,
    ...SURFACE_ELEVATION,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontFamily: FF.sansRegular,
    fontSize: 16,
    color: SURFACE.ink,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railOuter: {
    backgroundColor: SURFACE.rail,
    borderRadius: 12,
    padding: 4,
  },
  railContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  railTab: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: SURFACE_RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railTabActivo: {
    backgroundColor: SURFACE.paper,
    ...SURFACE_ELEVATION,
  },
  railLabel: {
    color: SURFACE.neutral,
    fontVariant: ['tabular-nums'],
  },
  railLabelActivo: {
    color: SURFACE.ink,
  },
  swipeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: SURFACE.brandSoft,
    borderRadius: 12,
    paddingLeft: SPACING.fixed.md,
    paddingRight: 4,
    minHeight: 44,
  },
  swipeHintText: {
    color: '#C4155F',
    flex: 1,
  },
  swipeHintClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  auxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.fixed.sm,
  },
  auxLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  lista: {
    paddingHorizontal: SPACING.fixed.md,
    paddingTop: SPACING.fixed.xs,
    gap: SPACING.fixed.sm,
  },
  listaAncha: {
    maxWidth: 1232,
    width: '100%',
    alignSelf: 'center',
  },
  gridRow: {
    gap: SPACING.fixed.md,
    marginBottom: SPACING.fixed.md,
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
  },
  mobileCell: {
    marginBottom: SPACING.fixed.sm,
  },
  cardFrame: {
    backgroundColor: SURFACE.paper,
    borderRadius: SURFACE_RADIUS.card,
    borderWidth: 1,
    borderColor: SURFACE.border,
    overflow: 'hidden',
    ...SURFACE_ELEVATION,
  },
  cardInner: {
    padding: SPACING.fixed.md,
    gap: 6,
    backgroundColor: SURFACE.paper,
  },
  cardPressed: {
    opacity: 0.94,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.fixed.sm,
  },
  servicio: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
  },
  monto: {
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  avisoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 2,
  },
  avisoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e6a817',
  },
  avisoText: {
    color: '#7A5B00',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.xs,
    marginTop: 6,
  },
  cardCta: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.fixed.md,
  },
  cardCtaPrimary: {
    backgroundColor: I.primary,
  },
  cardCtaDark: {
    backgroundColor: '#1F1F23',
  },
  cardCtaSoft: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: SURFACE.canvas,
    borderWidth: 1,
    borderColor: SURFACE.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.fixed.md,
  },
  moreBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: SURFACE.canvas,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swipeBtn: {
    width: ANCHO_ACCION,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  swipeBtnDark: {
    backgroundColor: '#1F1F23',
  },
  swipeBtnSlate: {
    backgroundColor: '#4B5563',
  },
  swipeBtnDanger: {
    backgroundColor: '#d93049',
  },
  vacio: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: SPACING.fixed.lg,
    gap: 6,
  },
  vacioSub: {
    textAlign: 'center',
    maxWidth: 280,
  },
});

export default CotizacionesVista;
