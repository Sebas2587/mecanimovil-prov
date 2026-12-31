import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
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
  Eye,
  FileEdit,
  MoreHorizontal,
  RotateCw,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useCotizacionesCanalTallerQuery } from '@/hooks/useCotizacionesCanalTallerQuery';
import { PIPELINE_COMERCIAL_QUERY_KEY } from '@/hooks/usePipelineComercialQuery';
import { useTallerShell } from '@/components/navigation/TallerShellContext';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { CotizacionDetalleSheet } from '@/components/taller/CotizacionDetalleSheet';
import { AgendarCitaMinimalSheet } from '@/components/minimal/AgendarCitaMinimalSheet';
import {
  ANCHO_ACCION_MINIMAL,
  FilaDeslizableMinimal,
} from '@/components/minimal/FilaDeslizableMinimal';
import {
  BotonIconoMinimal,
  ChipFiltro,
  EstadoPildora,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { showAlert, showConfirm } from '@/utils/platformAlert';
import { limpiarVistaTaller, ocultarFichaTaller } from '@/services/vistaTallerService';
import {
  estadoCotizacionVista,
  textoTotalCobradoAlCliente,
  type EstadoCotizacionVista,
} from '@/utils/cotizacionPresentacion';
import { lecturaTotalServidor } from '@/utils/totalesCotizacion';
import { esCotizacionDePrueba } from '@/utils/filtroCotizacionPrueba';
import { coincideBusquedaCotizacion } from '@/utils/busquedaCotizacion';
import { esperaRevisionTaller, resumenRevisionTaller } from '@/utils/decisionCotizador';
import { pendientesPrecioCotizacion } from '@/components/cotizacion/repuestoCerteza';
import {
  detalleSeguimiento,
  estadoSeguimiento,
  patenteSeguimiento,
  vehiculoSeguimiento,
} from '@/utils/seguimientoCotizacion';
import {
  pedirConfirmacionEliminarCotizacion,
  puedeEliminarCotizacion,
} from '@/utils/eliminarCotizacionTaller';
import { haptics } from '@/utils/haptics';
import cotizacionCanalService from '@/services/cotizacionCanalService';
import { CampanaNotificacionesV7 } from '@/components/v7/CampanaNotificacionesV7';
import { BotonMensajesV7 } from '@/components/v7/BotonMensajesV7';
import { AvisoCobroPendienteV7 } from '@/components/v7/AlertasConfiguracionV7';

type Filtro = 'todas' | 'revision' | EstadoCotizacionVista;

const FILTROS: { value: Filtro; label: string }[] = [
  { value: 'revision', label: 'Requieren acción' },
  { value: 'todas', label: 'Todas' },
  { value: 'borrador', label: 'Borradores' },
  { value: 'enviada', label: 'Enviadas' },
  { value: 'aceptada', label: 'Aprobadas' },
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
  const interCargada = useFuenteMinimal();

  const [filtro, setFiltro] = useState<Filtro>(filtroInicial(estadoInicial));
  useEffect(() => {
    setFiltro(filtroInicial(estadoInicial));
  }, [estadoInicial]);

  const [busqueda, setBusqueda] = useState('');
  const [consulta, setConsulta] = useState('');
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  const [ocultarPruebas, setOcultarPruebas] = useState(true);
  const [abiertaId, setAbiertaId] = useState<number | null>(null);
  const [agendarCotizacion, setAgendarCotizacion] = useState<CotizacionCanal | null>(null);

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

  const esperando = useMemo(() => {
    return baseLista
      .filter((c) => estadoCotizacionVista(c) === 'enviada')
      .reduce(
        (acc, c) => {
          const lectura = lecturaTotalServidor(c);
          if (lectura.total == null) return { ...acc, incompletos: acc.incompletos + 1, cantidad: acc.cantidad + 1 };
          return { ...acc, total: acc.total + lectura.total, cantidad: acc.cantidad + 1 };
        },
        { total: 0, incompletos: 0, cantidad: 0 },
      );
  }, [baseLista]);

  const seleccionarFiltro = useCallback((valor: Filtro) => {
    haptics.seleccion();
    setFiltro(valor);
  }, []);

  const tocarResumen = useCallback((valor: Filtro) => {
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
    if (cotizacion.tiene_horario_agendado && citaId) {
      router.push(`/cita-agenda-personal/${citaId}`);
      return;
    }
    if (cotizacion.estado === 'aceptada' || citaId) {
      setAgendarCotizacion(cotizacion);
      return;
    }
    router.push(`/cotizacion-canal/${cotizacion.id}`);
  }, []);

  const cerrarSheet = useCallback(() => setAbiertaId(null), []);
  const limpiarBusqueda = useCallback(() => {
    haptics.seleccion();
    setBusqueda('');
  }, []);
  const alternarBuscador = useCallback(() => {
    haptics.seleccion();
    setBuscadorAbierto((abierto) => {
      if (abierto) setBusqueda('');
      return !abierto;
    });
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

  const mostrarBuscador = buscadorAbierto || busqueda.length > 0;

  const cabecera = (
    <View style={[styles.topWrap, ancha && styles.anchoMax]}>
      <View style={styles.tituloFila}>
        <TextoMinimal peso="semi" size={ancha ? 40 : width < 360 ? 26 : 36} style={styles.titulo} accessibilityRole="header">
          Cotizaciones
        </TextoMinimal>
        <View style={[styles.accionesTitulo, width < 360 && { gap: 4 }]}>
        <BotonIconoMinimal
          onPress={alternarBuscador}
          label={mostrarBuscador ? 'Cerrar búsqueda' : 'Buscar cotizaciones'}
          activo={mostrarBuscador}
          testID="cotizaciones-buscar-toggle"
        >
          {mostrarBuscador ? (
            <X size={20} color={MINIMAL.sobreBlanco} strokeWidth={1.8} />
          ) : (
            <Search size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
          )}
        </BotonIconoMinimal>
        <BotonMensajesV7 />
        <CampanaNotificacionesV7 desde="cotizaciones" />
        </View>
      </View>

      <AvisoCobroPendienteV7 />

      {mostrarBuscador ? (
        <View style={styles.buscador}>
          <Search size={18} color={MINIMAL.tenue} strokeWidth={1.8} />
          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="Cliente, patente, marca o modelo"
            placeholderTextColor={MINIMAL.apagado}
            style={[styles.input, interCargada ? styles.inputInter : null]}
            autoCorrect={false}
            autoCapitalize="none"
            autoFocus
            accessibilityLabel="Buscar cotizaciones"
          />
          {busqueda ? (
            <Pressable
              onPress={limpiarBusqueda}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
            >
              <X size={16} color={MINIMAL.tinta} strokeWidth={1.8} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Resumen: monto pendiente de respuesta y cuántas necesitan acción del taller */}
      <View style={styles.resumenFila} testID="cotizaciones-kpi-row">
        <Pressable
          onPress={() => tocarResumen('enviada')}
          style={[styles.resumenPrincipal, filtro === 'enviada' && styles.resumenActivo]}
          accessibilityRole="button"
          accessibilityState={{ selected: filtro === 'enviada' }}
          accessibilityLabel={`Por cobrar si los clientes aprueban: ${cargandoLista ? 'cargando' : formatearMontoCLP(esperando.total)}`}
          testID="cotizaciones-resumen-esperando"
        >
          <TextoMinimal size={14} color={MINIMAL.secundario}>
            Por cobrar si los clientes aprueban
          </TextoMinimal>
          <TextoMinimal peso="semi" size={30} style={styles.cifra}>
            {cargandoLista ? '–' : formatearMontoCLP(esperando.total)}
          </TextoMinimal>
          <TextoMinimal size={13} color={MINIMAL.apagado} style={styles.resumenNota}>
            {cargandoLista
              ? 'Cargando…'
              : esperando.cantidad === 0
                ? 'No hay cotizaciones esperando respuesta'
                : `Suma de ${esperando.cantidad} ${esperando.cantidad === 1 ? 'cotización que espera' : 'cotizaciones que esperan'} respuesta${esperando.incompletos > 0 ? ` · ${esperando.incompletos} sin total` : ''}`}
          </TextoMinimal>
        </Pressable>
        <Pressable
          onPress={() => tocarResumen('revision')}
          style={[styles.resumenLateral, filtro === 'revision' && styles.resumenActivo]}
          accessibilityRole="button"
          accessibilityState={{ selected: filtro === 'revision' }}
          accessibilityLabel={`Necesitan tu acción: ${cargandoLista ? 'cargando' : conteos.revision}`}
          testID="cotizaciones-resumen-accion"
        >
          <TextoMinimal peso="semi" size={30} style={styles.cifra}>
            {cargandoLista ? '–' : String(conteos.revision)}
          </TextoMinimal>
          <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.resumenLateralTexto}>
            {conteos.revision === 1 && !cargandoLista ? 'necesita tu acción' : 'necesitan tu acción'}
          </TextoMinimal>
        </Pressable>
      </View>

      {/* Filtros en una fila que se desliza */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filtrosScroll}
        contentContainerStyle={styles.filtros}
      >
        {FILTROS.map((item) => (
          <ChipFiltro
            key={item.value}
            etiqueta={item.label}
            activo={filtro === item.value}
            onPress={() => seleccionarFiltro(item.value)}
            testID={`filtro-cotizacion-${item.value}`}
          />
        ))}
      </ScrollView>

      {query.isError && query.data != null ? (
        <View style={styles.avisoError} testID="cotizaciones-error-parcial">
          <TextoMinimal size={13} color={MINIMAL.secundario} style={styles.flexUno}>
            No se pudo actualizar. Desliza hacia abajo para reintentar.
          </TextoMinimal>
        </View>
      ) : null}

      {!cargandoLista && (pruebas.length > 0 || (puedeLimpiarLista && visibles.length > 0)) ? (
        <View style={styles.auxRow}>
          {pruebas.length > 0 ? (
            <Pressable
              onPress={() => setOcultarPruebas((actual) => !actual)}
              style={styles.auxLink}
              accessibilityRole="button"
            >
              <TextoMinimal peso="semi" size={13} color={MINIMAL.tenue}>
                {ocultarPruebas
                  ? `${pruebas.length === 1 ? '1 prueba oculta' : `${pruebas.length} pruebas ocultas`} · Ver`
                  : 'Ocultar pruebas'}
              </TextoMinimal>
            </Pressable>
          ) : null}
          {puedeLimpiarLista && visibles.length > 0 ? (
            <Pressable onPress={limpiarLista} style={styles.auxLink} accessibilityRole="button">
              <TextoMinimal peso="semi" size={13} color={MINIMAL.tinta}>
                Limpiar lista
              </TextoMinimal>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const vacio = cargandoLista ? (
    <View style={styles.esqueleto} testID="cotizaciones-cargando" accessibilityLabel="Cargando cotizaciones">
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.esqueletoTarjeta}>
          <View style={styles.esqueletoFila}>
            <View style={[styles.esqueletoBloque, { width: 76, height: 24 }]} />
            <View style={[styles.esqueletoBloque, { width: 120, height: 24, borderRadius: 12 }]} />
          </View>
          <View style={[styles.esqueletoBloque, { width: '60%', height: 18, marginTop: 12 }]} />
          <View style={[styles.esqueletoBloque, { width: '40%', height: 14, marginTop: 8 }]} />
        </View>
      ))}
      <ActivityIndicator color={MINIMAL.tenue} style={styles.esqueletoSpinner} />
    </View>
  ) : query.isError ? (
    <View style={styles.vacio} testID="cotizaciones-error">
      <TextoMinimal peso="semi" size={17}>
        No se pudieron cargar las cotizaciones
      </TextoMinimal>
      <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.vacioSub}>
        Revisa tu conexión e intenta de nuevo.
      </TextoMinimal>
      <Pressable
        onPress={() => void query.refetch()}
        style={styles.reintentar}
        accessibilityRole="button"
        accessibilityLabel="Reintentar"
      >
        <RotateCw size={16} color={MINIMAL.sobreBlanco} strokeWidth={2} />
        <TextoMinimal peso="semi" size={15} color={MINIMAL.sobreBlanco}>
          Reintentar
        </TextoMinimal>
      </Pressable>
    </View>
  ) : (
    <View style={styles.vacio} testID="cotizaciones-vacio">
      <TextoMinimal peso="semi" size={17}>
        {busqueda.trim() ? 'Sin resultados' : 'Sin cotizaciones en esta vista'}
      </TextoMinimal>
      <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.vacioSub}>
        {busqueda.trim()
          ? 'Prueba con otra patente, marca o nombre de cliente.'
          : 'Cuando crees o recibas una cotización aparecerá aquí.'}
      </TextoMinimal>
    </View>
  );

  return (
    <FuenteMinimalContext.Provider value={interCargada}>
      <View
        style={[styles.screen, { paddingTop: ocupaTope ? 4 : insets.top }]}
        testID="cotizaciones-minimal"
      >
        <FlatList
          key={columnas}
          data={query.isError && query.data == null ? [] : visibles}
          keyExtractor={(item) => String(item.id)}
          numColumns={columnas}
          columnWrapperStyle={columnas > 1 ? styles.gridRow : undefined}
          contentContainerStyle={[
            styles.lista,
            ancha && styles.listaAncha,
            { paddingBottom: accionFlotante ? 96 : 120 },
          ]}
          ListHeaderComponent={cabecera}
          refreshControl={(
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={MINIMAL.tinta}
              colors={[MINIMAL.tinta]}
              progressBackgroundColor={MINIMAL.elevado}
            />
          )}
          ListEmptyComponent={vacio}
          renderItem={({ item }) => (
            <View style={columnas > 1 ? [styles.gridCell, { maxWidth: `${100 / columnas}%` }] : styles.mobileCell}>
              <CotizacionTarjeta
                cotizacion={item}
                usarSwipe={!ancha}
                mostrarMas={ancha}
                onAbrirDetalle={abrirSheet}
                onAbrirDocumento={abrirDocumento}
                onAgendar={agendar}
                onQuitar={quitarCotizacion}
                onEliminar={eliminarCotizacion}
              />
            </View>
          )}
        />

        <CotizacionDetalleSheet
          cotizacionId={abiertaId}
          onClose={cerrarSheet}
          oscuro
          onAgendarCotizacion={setAgendarCotizacion}
        />

        <AgendarCitaMinimalSheet
          visible={agendarCotizacion != null}
          cotizacion={agendarCotizacion}
          citaId={agendarCotizacion?.cita_personal_id ?? agendarCotizacion?.cita_origen_id ?? null}
          onClose={() => setAgendarCotizacion(null)}
          onAgendada={() => {
            void query.refetch();
          }}
          onAbrirAgendaCompleta={(cid) => router.push(`/cita-agenda-personal/${cid}?agendar=1`)}
        />
      </View>
    </FuenteMinimalContext.Provider>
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

const CotizacionTarjeta = memo(function CotizacionTarjeta({
  cotizacion,
  usarSwipe,
  mostrarMas,
  onAbrirDetalle,
  onAbrirDocumento,
  onAgendar,
  onQuitar,
  onEliminar,
}: {
  cotizacion: CotizacionCanal;
  usarSwipe: boolean;
  mostrarMas: boolean;
  onAbrirDetalle: (id: number) => void;
  onAbrirDocumento: (id: number) => void;
  onAgendar: (cotizacion: CotizacionCanal) => void;
  onQuitar: (cotizacion: CotizacionCanal) => void;
  onEliminar: (cotizacion: CotizacionCanal) => void;
}) {
  const estadoVista = estadoCotizacionVista(cotizacion);
  const revision = resumenRevisionTaller(cotizacion);
  const pendientesPrecio = pendientesPrecioCotizacion(cotizacion).length;
  const estado = estadoSeguimiento(cotizacion, revision.espera);
  const avisoRevision = pendientesPrecio > 0 && estadoVista === 'borrador'
    ? (pendientesPrecio === 1 ? '1 precio sin fijar' : `${pendientesPrecio} precios sin fijar`)
    : revision.espera
      ? (revision.dudas > 0
        ? (revision.dudas === 1 ? '1 aviso por confirmar' : `${revision.dudas} avisos por confirmar`)
        : (revision.sugerencias === 1 ? '1 sugerencia por decidir' : `${revision.sugerencias} sugerencias por decidir`))
      : null;
  const detalle = detalleSeguimiento(cotizacion, estado, avisoRevision);
  const vehiculo = vehiculoSeguimiento(cotizacion);
  const patente = patenteSeguimiento(cotizacion.vehiculo_patente);
  const cliente = cotizacion.cliente_nombre?.trim() || 'Cliente';
  const totalTexto = textoTotalCobradoAlCliente(cotizacion);
  const sinPrecio = totalTexto === 'Incompleto' || !totalTexto || totalTexto === '$0';

  const [deslizada, setDeslizada] = useState(false);
  const { width: anchoPantalla } = useWindowDimensions();

  const puedeBorrar = estadoVista === 'borrador' && puedeEliminarCotizacion(cotizacion);
  const puedeQuitar = estadoVista === 'rechazada' || estadoVista === 'entregada';

  const cardInner = (
    <Pressable
      onPress={() => onAbrirDocumento(cotizacion.id)}
      onLongPress={() => {
        haptics.medio();
        onAbrirDetalle(cotizacion.id);
      }}
      style={({ pressed }) => [styles.cardInner, deslizada && { paddingLeft: ANCHO_ACCION_MINIMAL * 2 + 16 }, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Cotización ${vehiculo}, patente ${patente}, ${cliente}, ${estado.etiqueta}, ${totalTexto}`}
      accessibilityHint="Mantén presionado para ver más acciones"
      testID={`cotizacion-card-${cotizacion.id}`}
    >
      <View style={[styles.cardTop, deslizada && anchoPantalla < 360 && styles.soloInicio]}>
        <PlacaPatente texto={patente} />
        {deslizada && anchoPantalla < 360 ? null : <EstadoPildora etiqueta={estado.etiqueta} tono={estado.tono} />}
      {mostrarMas ? (
        <Pressable
          onPress={() => onAbrirDetalle(cotizacion.id)}
          style={styles.moreBtn}
          accessibilityRole="button"
          accessibilityLabel={`Más acciones para ${cliente}`}
          testID={`cotizacion-more-${cotizacion.id}`}
        >
          <MoreHorizontal size={18} color={MINIMAL.tenue} />
        </Pressable>
      ) : null}
      </View>
      <TextoMinimal peso="semi" size={18} style={styles.vehiculo} numberOfLines={1}>
        {vehiculo}
      </TextoMinimal>
      <View style={[styles.cardBot, deslizada && anchoPantalla < 360 && styles.soloInicio]}>
        {deslizada && anchoPantalla < 360 ? null : (
          <TextoMinimal size={15} color={MINIMAL.servicio} style={styles.detalle} numberOfLines={1}>
            {detalle}
          </TextoMinimal>
        )}
        <TextoMinimal
          peso="semi"
          size={16}
          color={sinPrecio ? MINIMAL.servicio : MINIMAL.tinta}
          style={styles.monto}
        >
          {sinPrecio ? 'Sin precio' : totalTexto}
        </TextoMinimal>
      </View>
    </Pressable>
  );

  if (!usarSwipe) {
    return <View style={styles.cardFrame}>{cardInner}</View>;
  }

  const anchoSwipe = ANCHO_ACCION_MINIMAL * 2;
  return (
    <FilaDeslizableMinimal
      anchoAcciones={anchoSwipe}
      onCambioAbierto={setDeslizada}
      acciones={(cerrar) => (
        <>
          <Pressable
            onPress={() => {
              cerrar();
              if (estadoVista === 'aceptada') onAgendar(cotizacion);
              else onAbrirDocumento(cotizacion.id);
            }}
            style={[styles.swipeBtn, styles.swipeBtnClaro]}
            accessibilityRole="button"
            accessibilityLabel={estadoVista === 'aceptada' ? 'Agendar' : estadoVista === 'borrador' ? 'Revisar' : 'Abrir'}
          >
            {estadoVista === 'aceptada' ? (
              <CalendarCheck size={20} color={MINIMAL.sobreBlanco} strokeWidth={1.8} />
            ) : estadoVista === 'borrador' ? (
              <FileEdit size={20} color={MINIMAL.sobreBlanco} strokeWidth={1.8} />
            ) : (
              <Eye size={20} color={MINIMAL.sobreBlanco} strokeWidth={1.8} />
            )}
            <TextoMinimal peso="medio" size={12.5} color={MINIMAL.sobreBlanco}>
              {estadoVista === 'aceptada' ? 'Agendar' : estadoVista === 'borrador' ? 'Revisar' : 'Abrir'}
            </TextoMinimal>
          </Pressable>
          <Pressable
            onPress={() => {
              cerrar();
              if (puedeBorrar) onEliminar(cotizacion);
              else if (puedeQuitar) onQuitar(cotizacion);
              else onAbrirDetalle(cotizacion.id);
            }}
            style={[styles.swipeBtn, styles.swipeBtnOscuro]}
            accessibilityRole="button"
            accessibilityLabel={puedeBorrar ? 'Eliminar' : puedeQuitar ? 'Quitar' : 'Opciones'}
          >
            {puedeBorrar ? (
              <Trash2 size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            ) : puedeQuitar ? (
              <Archive size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            ) : (
              <MoreHorizontal size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
            )}
            <TextoMinimal peso="medio" size={12.5} color={MINIMAL.tinta}>
              {puedeBorrar ? 'Eliminar' : puedeQuitar ? 'Quitar' : 'Opciones'}
            </TextoMinimal>
          </Pressable>
        </>
      )}
    >
      {cardInner}
    </FilaDeslizableMinimal>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  flexUno: { flex: 1 },
  topWrap: {
    paddingBottom: 10,
  },
  anchoMax: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
  },
  accionesTitulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  tituloFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    gap: 12,
  },
  titulo: {
    flexShrink: 1,
    letterSpacing: -1,
    lineHeight: 40,
  },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: MINIMAL.chip,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    paddingLeft: 16,
    paddingRight: 4,
    minHeight: 48,
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    fontSize: 16,
    color: MINIMAL.tinta,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  inputInter: {
    fontFamily: 'Inter_400Regular',
  },
  clearBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumenFila: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  resumenPrincipal: {
    flex: 1,
    minWidth: 0,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  resumenLateral: {
    width: 104,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 16,
    justifyContent: 'center',
  },
  resumenActivo: {
    borderColor: 'rgba(255,255,255,0.32)',
    backgroundColor: MINIMAL.tarjetaActiva,
  },
  cifra: {
    letterSpacing: -0.9,
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  resumenNota: {
    marginTop: 6,
    lineHeight: 17,
  },
  resumenLateralTexto: {
    marginTop: 4,
    lineHeight: 17,
  },
  filtrosScroll: {
    marginTop: 16,
    flexGrow: 0,
  },
  filtros: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 6,
  },
  avisoError: {
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  auxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  auxLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  lista: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  listaAncha: {
    maxWidth: 1232,
    width: '100%',
    alignSelf: 'center',
  },
  gridRow: {
    gap: 12,
    marginBottom: 10,
  },
  gridCell: {
    flex: 1,
    minWidth: 0,
  },
  mobileCell: {
    marginBottom: 10,
  },
  cardFrame: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    overflow: 'hidden',
  },
  cardInner: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  cardInnerConMas: {
    paddingRight: 44,
  },
  soloInicio: {
    justifyContent: 'flex-start',
  },
  cardPressed: {
    backgroundColor: MINIMAL.tarjetaActiva,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  vehiculo: {
    marginTop: 10,
    letterSpacing: -0.27,
  },
  cardBot: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 4,
  },
  detalle: {
    flex: 1,
    minWidth: 0,
  },
  montoConMas: {
    marginRight: 40,
  },
  monto: {
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
  },
  moreBtn: {
    width: 44,
    height: 44,
    marginVertical: -8,
    marginRight: -10,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
      },
  swipeBtn: {
    width: ANCHO_ACCION_MINIMAL,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  swipeBtnClaro: {
    backgroundColor: MINIMAL.blanco,
  },
  swipeBtnOscuro: {
    backgroundColor: MINIMAL.accionSecundaria,
  },
  esqueleto: {
    gap: 10,
    paddingTop: 4,
  },
  esqueletoTarjeta: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  esqueletoFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  esqueletoBloque: {
    backgroundColor: MINIMAL.elevado,
    borderRadius: 8,
  },
  esqueletoSpinner: {
    marginTop: 8,
  },
  vacio: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 6,
  },
  vacioSub: {
    textAlign: 'center',
    maxWidth: 280,
  },
  reintentar: {
    marginTop: 12,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: MINIMAL.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

export default CotizacionesVista;
