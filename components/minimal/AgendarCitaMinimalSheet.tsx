import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useSheetDismissGesture } from '@/app/design-system/components/useSheetDismissGesture';
import {
  BotonIconoMinimal,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { useEquipoTallerQuery } from '@/hooks/useEquipoTallerQuery';
import { COTIZACION_CANAL_DETALLE_QUERY_KEY } from '@/hooks/useCotizacionCanalDetalleQuery';
import { COTIZACIONES_CANAL_QUERY_KEY } from '@/hooks/useCotizacionesCanalTallerQuery';
import { PIPELINE_COMERCIAL_QUERY_KEY } from '@/hooks/usePipelineComercialQuery';
import { useVerMontos } from '@/hooks/useVerMontos';
import {
  agendaProveedorService,
  type CitaAgendaPersonal,
} from '@/services/agendaProveedorService';
import cotizacionCanalService, { type CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  obtenerDiasDisponiblesAgenda,
  obtenerDisponibilidadConDuracion,
  type DisponibilidadConDuracion,
} from '@/services/disponibilidadProveedorService';
import { mecanicoCompatibleConTipoServicio } from '@/services/equipoTallerService';
import {
  construirBloquesHora,
  descargarIcsWeb,
  etiquetaBotonConfirmar,
  etiquetaMesVentana,
  etiquetaSubtituloAgendada,
  generarContenidoIcs,
  generarVentanaDias,
  horaCorta,
} from '@/utils/agendarMinimal';
import { sumarMinutosAHora } from '@/utils/citaPersonalHorario';
import { textoTotalCobradoAlCliente } from '@/utils/cotizacionPresentacion';
import { haptics } from '@/utils/haptics';
import { invalidateProveedorComercialQueries } from '@/utils/invalidateProveedorComercial';
import { showAlert } from '@/utils/platformAlert';
import {
  patenteSeguimiento,
  vehiculoSeguimiento,
} from '@/utils/seguimientoCotizacion';

const TALLER = -1;
const DURACIONES = [30, 60, 90, 120] as const;
const IS_WEB = Platform.OS === 'web';

export interface AgendarCitaMinimalSheetProps {
  visible: boolean;
  cotizacion: CotizacionCanal | null;
  citaId?: number | null;
  onClose: () => void;
  onAgendada?: (info: { fecha: string; hora: string; citaId: number }) => void;
  onAbrirAgendaCompleta?: (citaId: number) => void;
}

export function AgendarCitaMinimalSheet({
  visible,
  cotizacion,
  citaId: citaIdProp,
  onClose,
  onAgendada,
  onAbrirAgendaCompleta,
}: AgendarCitaMinimalSheetProps) {
  const interCargada = useFuenteMinimal();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancha = width >= 720;
  const estrecha = width < 360;
  const verMontos = useVerMontos();
  const queryClient = useQueryClient();
  const equipo = useEquipoTallerQuery(visible);

  const [paginaSemana, setPaginaSemana] = useState(0);
  const [diasServidor, setDiasServidor] = useState<string[] | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [cita, setCita] = useState<CitaAgendaPersonal | null>(null);
  const [mecanicoId, setMecanicoId] = useState<number | null>(null);
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadConDuracion | null>(null);
  const [cargandoHoras, setCargandoHoras] = useState(false);
  const [horaSeleccionada, setHoraSeleccionada] = useState<string | null>(null);
  const [duracion, setDuracion] = useState<number>(60);
  const [guardando, setGuardando] = useState(false);
  const [confirmada, setConfirmada] = useState<{ fecha: string; hora: string; citaId: number } | null>(null);
  const [icsDescargado, setIcsDescargado] = useState(false);

  const cerrarTodo = useCallback(() => {
    setConfirmada(null);
    setIcsDescargado(false);
    onClose();
  }, [onClose]);

  const { translateY, panHandlers, reset } = useSheetDismissGesture(cerrarTodo);

  const diasVentana = useMemo(
    () => generarVentanaDias(diasServidor, paginaSemana),
    [diasServidor, paginaSemana],
  );
  const mesLabel = useMemo(() => etiquetaMesVentana(diasVentana), [diasVentana]);

  const mecanicos = useMemo(() => {
    const tipo = (cita?.tipo_servicio || cotizacion?.modalidad) === 'domicilio' ? 'domicilio' : 'taller';
    const lista = Array.isArray(equipo.data?.miembros) ? equipo.data.miembros : [];
    return lista.filter(
      (miembro) => miembro.rol === 'mecanico'
        && miembro.activo
        && mecanicoCompatibleConTipoServicio(miembro, tipo),
    );
  }, [cita?.tipo_servicio, cotizacion?.modalidad, equipo.data?.miembros]);

  const bloques = useMemo(
    () => construirBloquesHora(disponibilidad, duracion),
    [disponibilidad, duracion],
  );

  // Inicializar al abrir
  useEffect(() => {
    if (!visible) return;
    reset();
    setPaginaSemana(0);
    setDiasServidor(null);
    setCita(null);
    setMecanicoId(null);
    setDisponibilidad(null);
    setHoraSeleccionada(null);
    setConfirmada(null);
    setIcsDescargado(false);
    const durInicial = cotizacion?.duracion_minutos_estimada
      ? Math.max(30, Math.round(cotizacion.duracion_minutos_estimada / 30) * 30)
      : 60;
    setDuracion(durInicial);

    const iniciales = generarVentanaDias(null, 0);
    setFecha(iniciales[0]?.iso ?? null);

    let cancelado = false;
    void (async () => {
      try {
        let id = citaIdProp ?? cotizacion?.cita_personal_id ?? null;
        if (!id && cotizacion?.id) {
          const fresca = await cotizacionCanalService.obtener(cotizacion.id);
          id = fresca.cita_personal_id ?? null;
          if (!cancelado && fresca.duracion_minutos_estimada) {
            setDuracion(Math.max(30, Math.round(fresca.duracion_minutos_estimada / 30) * 30));
          }
        }
        if (!id) return;
        const resp = await agendaProveedorService.obtenerCita(id);
        if (cancelado || !resp.success || !resp.data) return;
        setCita(resp.data);
        if (resp.data.duracion_minutos) {
          setDuracion(Math.max(30, resp.data.duracion_minutos));
        }
      } catch {
        // Sigue utilizable con los datos de la cotización
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [citaIdProp, cotizacion?.cita_personal_id, cotizacion?.duracion_minutos_estimada, cotizacion?.id, reset, visible]);

  // Días disponibles reales (hasta 60 días para poder llegar a fechas lejanas)
  useEffect(() => {
    if (!visible) return;
    let cancelado = false;
    const modalidad = (cita?.tipo_servicio || cotizacion?.modalidad) === 'domicilio'
      ? ('a_domicilio' as const)
      : ('en_taller' as const);
    void obtenerDiasDisponiblesAgenda({
      ofertaServicioId: cita?.detalle?.oferta_servicio_id ?? undefined,
      modalidad,
      dias: 60,
      contexto: 'agenda_personal',
    }).then((data) => {
      if (cancelado) return;
      const fechas = (data.fechas_disponibles ?? []).slice().sort();
      if (fechas.length === 0) return;
      setDiasServidor(fechas);
      setFecha((actual) => (actual && fechas.includes(actual) ? actual : fechas[0]));
    }).catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [cita?.detalle?.oferta_servicio_id, cita?.tipo_servicio, cotizacion?.modalidad, visible]);

  // Disponibilidad horaria real del día seleccionado
  useEffect(() => {
    if (!visible || !fecha) return;
    let cancelado = false;
    setHoraSeleccionada(null);
    setCargandoHoras(true);
    const modalidad = (cita?.tipo_servicio || cotizacion?.modalidad) === 'domicilio'
      ? ('a_domicilio' as const)
      : ('en_taller' as const);

    void obtenerDisponibilidadConDuracion({
      fecha,
      ofertaServicioId: cita?.detalle?.oferta_servicio_id ?? undefined,
      modalidad,
      miembroTallerId: mecanicoId != null && mecanicoId > 0 ? mecanicoId : undefined,
      contexto: 'agenda_personal',
    }).then((data) => {
      if (!cancelado) setDisponibilidad(data);
    }).catch(() => {
      if (!cancelado) setDisponibilidad(null);
    }).finally(() => {
      if (!cancelado) setCargandoHoras(false);
    });

    return () => {
      cancelado = true;
    };
  }, [cita?.detalle?.oferta_servicio_id, cita?.tipo_servicio, cotizacion?.modalidad, fecha, mecanicoId, visible]);

  const confirmar = useCallback(async () => {
    if (!fecha || !horaSeleccionada || guardando) return;
    setGuardando(true);
    try {
      let citaLista = cita;
      if (!citaLista) {
        let id = citaIdProp ?? cotizacion?.cita_personal_id ?? null;
        if (!id && cotizacion?.id) {
          const fresca = await cotizacionCanalService.obtener(cotizacion.id);
          id = fresca.cita_personal_id ?? null;
        }
        if (!id && cotizacion?.id) {
          const activas = await agendaProveedorService.obtenerCitasActivas();
          id = activas.data?.find((item) => item.cotizacion_canal_origen_id === cotizacion.id)?.id ?? null;
        }
        if (!id) {
          showAlert('Todavía no se puede confirmar', 'Abre la cotización aceptada y vuelve a agendar desde ahí.');
          return;
        }
        const respCita = await agendaProveedorService.obtenerCita(id);
        if (!respCita.success || !respCita.data) {
          showAlert('No se pudo agendar', 'No encontramos la cita de esta cotización.');
          return;
        }
        citaLista = respCita.data;
      }

      const inicio = horaCorta(horaSeleccionada);
      const payload = {
        fecha_servicio: fecha,
        hora_servicio: `${inicio}:00`,
        duracion_minutos: duracion,
        tipo_servicio: citaLista.tipo_servicio,
        miembro_taller: mecanicoId != null && mecanicoId > 0 ? mecanicoId : null,
        detalle: {
          cliente_nombre: citaLista.detalle?.cliente_nombre,
          cliente_telefono: citaLista.detalle?.cliente_telefono,
          vehiculo_marca: citaLista.detalle?.vehiculo_marca,
          vehiculo_modelo: citaLista.detalle?.vehiculo_modelo,
          vehiculo_patente: citaLista.detalle?.vehiculo_patente,
          servicio_nombre: citaLista.detalle?.servicio_nombre || citaLista.detalle?.servicio_nombre_resuelto,
          descripcion: citaLista.detalle?.descripcion,
          direccion: citaLista.detalle?.direccion,
          precio_referencia: citaLista.detalle?.precio_referencia,
          oferta_servicio_id: citaLista.detalle?.oferta_servicio_id,
        },
      };

      const validacion = await agendaProveedorService.validarSlot({
        ...payload,
        excluir_cita_id: citaLista.id,
      });
      if (!validacion.success || !validacion.data?.valido) {
        showAlert('Horario no disponible', validacion.data?.error || validacion.message || 'Elige otro horario.');
        return;
      }

      const resp = await agendaProveedorService.actualizarCita(citaLista.id, payload);
      if (!resp.success || !resp.data) {
        showAlert('No se pudo agendar', resp.message || 'Revisa el horario e inténtalo de nuevo.');
        return;
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['agenda-calendario'] }),
        queryClient.invalidateQueries({ queryKey: [PIPELINE_COMERCIAL_QUERY_KEY] }),
        queryClient.invalidateQueries({ queryKey: [COTIZACIONES_CANAL_QUERY_KEY] }),
        cotizacion?.id
          ? queryClient.invalidateQueries({ queryKey: [COTIZACION_CANAL_DETALLE_QUERY_KEY, cotizacion.id] })
          : Promise.resolve(),
      ]);
      invalidateProveedorComercialQueries(queryClient);

      haptics.medio();
      const info = { fecha, hora: inicio, citaId: citaLista.id };
      setConfirmada(info);
      onAgendada?.(info);
    } catch {
      showAlert('No se pudo agendar', 'Revisa el horario e inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  }, [cita, citaIdProp, cotizacion, duracion, fecha, guardando, horaSeleccionada, mecanicoId, onAgendada, queryClient]);

  const descargarCalendario = useCallback(() => {
    if (!confirmada || !IS_WEB) return;
    const pat = cotizacion ? patenteSeguimiento(cotizacion.vehiculo_patente) : '';
    const srv = cotizacion?.servicio_nombre?.trim() || 'Cita de taller';
    const veh = cotizacion ? vehiculoSeguimiento(cotizacion) : '';
    const cli = cotizacion?.cliente_nombre?.trim() || '';
    const contenido = generarContenidoIcs({
      titulo: [srv, pat].filter(Boolean).join(' · '),
      descripcion: [cli, veh].filter(Boolean).join(' · '),
      ubicacion: cotizacion?.modalidad === 'domicilio'
        ? (cotizacion.direccion_servicio || 'A domicilio')
        : 'Taller',
      fechaIso: confirmada.fecha,
      horaInicio: confirmada.hora,
      duracionMinutos: duracion,
    });
    if (descargarIcsWeb(contenido, `cita-${confirmada.fecha}.ics`)) {
      setIcsDescargado(true);
    }
  }, [confirmada, cotizacion, duracion]);

  if (!visible) return null;

  const patente = cotizacion ? patenteSeguimiento(cotizacion.vehiculo_patente) : '';
  const vehBase = cotizacion ? vehiculoSeguimiento(cotizacion) : '';
  const cil = (cotizacion?.vehiculo_cilindraje || '').trim();
  const vehCompleto = cil && !vehBase.includes(cil) ? `${vehBase} · ${cil}` : vehBase;
  const servicio = cotizacion?.servicio_nombre?.trim() || 'Servicio';
  const cliente = cotizacion?.cliente_nombre?.trim() || 'Cliente';
  const subtituloSheet = [
    patente,
    [cotizacion?.vehiculo_marca, cotizacion?.vehiculo_modelo].filter(Boolean).join(' '),
    servicio,
  ].filter(Boolean).join(' · ');
  const resolvedCitaId = cita?.id ?? citaIdProp ?? cotizacion?.cita_personal_id ?? null;

  // Vista 09: Confirmación sobria «Agendada»
  if (confirmada) {
    const pasos = [
      { etiqueta: 'Borrador', estado: 'hecho' as const },
      { etiqueta: 'Enviada', estado: 'hecho' as const },
      { etiqueta: 'Aprobada', estado: 'hecho' as const },
      { etiqueta: 'Agendada', estado: 'actual' as const },
    ];
    const totalTexto = cotizacion ? textoTotalCobradoAlCliente(cotizacion) : null;

    return (
      <Modal
        visible={visible}
        transparent={false}
        animationType="fade"
        onRequestClose={cerrarTodo}
        statusBarTranslucent
      >
        <FuenteMinimalContext.Provider value={interCargada}>
          <View
            style={[
              styles.doneScreen,
              {
                paddingTop: Math.max(insets.top, 12),
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
            testID="agendada-minimal-confirmacion"
          >
            <View style={[styles.doneCol, ancha && styles.doneColAncha]}>
              <View style={styles.doneTopBar}>
                <View style={styles.spacer44} />
                <BotonIconoMinimal onPress={cerrarTodo} label="Cerrar" testID="agendada-minimal-cerrar">
                  <X size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                </BotonIconoMinimal>
              </View>

              <ScrollView
                style={styles.flex}
                contentContainerStyle={styles.doneScroll}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.doneIc}>
                  <Check size={34} color={MINIMAL.sobreBlanco} strokeWidth={2.2} />
                </View>

                <TextoMinimal
                  peso="semi"
                  size={estrecha ? 32 : 36}
                  style={styles.doneTitle}
                  accessibilityRole="header"
                >
                  Agendada
                </TextoMinimal>

                <TextoMinimal size={17} color={MINIMAL.filtro} style={styles.doneSub}>
                  {etiquetaSubtituloAgendada(confirmada.fecha, confirmada.hora)}
                </TextoMinimal>

                {/* Línea de estados (v1 #s9 .tl) */}
                <View style={[styles.tl, estrecha && styles.tlEstrecha]}>
                  {pasos.map((p, idx) => (
                    <React.Fragment key={p.etiqueta}>
                      <View style={[styles.tlItem, estrecha && styles.tlItemEstrecha]}>
                        <View style={[styles.tlDot, p.estado === 'hecho' ? styles.tlDotHecho : styles.tlDotActual]}>
                          {p.estado === 'hecho' ? (
                            <Check size={12} color={MINIMAL.sobreBlanco} strokeWidth={2.6} />
                          ) : (
                            <View style={styles.tlInnerDot} />
                          )}
                        </View>
                        <TextoMinimal
                          peso={p.estado === 'actual' ? 'semi' : 'regular'}
                          size={estrecha ? 11.5 : 12.5}
                          color={p.estado === 'actual' ? MINIMAL.tinta : MINIMAL.filtro}
                          numberOfLines={1}
                        >
                          {p.etiqueta}
                        </TextoMinimal>
                      </View>
                      {idx < pasos.length - 1 ? <View style={styles.tlLine} /> : null}
                    </React.Fragment>
                  ))}
                </View>

                {/* Tarjeta resumen (v1 #s9 .dcard) */}
                {cotizacion ? (
                  <View style={styles.dcard}>
                    <View style={styles.qcTop}>
                      <PlacaPatente texto={patente} />
                      <TextoMinimal size={14} color={MINIMAL.secundario} numberOfLines={1} style={styles.cli}>
                        {cliente}
                      </TextoMinimal>
                    </View>
                    <TextoMinimal peso="semi" size={19} style={styles.qcVeh} numberOfLines={2}>
                      {vehCompleto}
                    </TextoMinimal>
                    <View style={styles.dsep} />
                    <View style={[styles.drow, !verMontos && styles.rowLast]}>
                      <TextoMinimal size={16} color="#E4E4E7">Servicio</TextoMinimal>
                      <TextoMinimal peso="medio" size={16} numberOfLines={1} style={styles.drowVal}>
                        {servicio}
                      </TextoMinimal>
                    </View>
                    {verMontos && totalTexto ? (
                      <View style={[styles.drow, styles.rowLast]}>
                        <TextoMinimal size={16} color={MINIMAL.tenue}>Total</TextoMinimal>
                        <TextoMinimal peso="semi" size={18} style={styles.tabular}>
                          {totalTexto}
                        </TextoMinimal>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>

              <View style={styles.doneCtas}>
                <Pressable
                  onPress={cerrarTodo}
                  style={styles.btnPri}
                  accessibilityRole="button"
                  accessibilityLabel="Listo"
                  testID="agendada-minimal-listo"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                    Listo
                  </TextoMinimal>
                </Pressable>

                {IS_WEB ? (
                  <Pressable
                    onPress={descargarCalendario}
                    style={styles.btnSec}
                    accessibilityRole="button"
                    accessibilityLabel="Agregar al calendario"
                    testID="agendada-minimal-ics"
                  >
                    <Calendar size={18} color={MINIMAL.tinta} strokeWidth={1.9} />
                    <TextoMinimal peso="semi" size={17} color={MINIMAL.tinta}>
                      {icsDescargado ? 'Calendario descargado (.ics)' : 'Agregar al calendario'}
                    </TextoMinimal>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        </FuenteMinimalContext.Provider>
      </Modal>
    );
  }

  // Vista 08: Hoja inferior arrastrable «Agendar»
  return (
    <Modal
      visible={visible}
      transparent
      animationType={ancha ? 'fade' : 'slide'}
      onRequestClose={cerrarTodo}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      <FuenteMinimalContext.Provider value={interCargada}>
        <View style={[styles.overlay, ancha && styles.overlayDesktop]} testID="agendar-minimal-sheet">
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={cerrarTodo}
            accessibilityRole="button"
            accessibilityLabel="Cerrar agenda"
          />
          <Animated.View
            collapsable={false}
            style={[
              styles.sheet,
              estrecha && styles.sheetEstrecha,
              ancha && styles.sheetDesktop,
              {
                paddingBottom: ancha ? 24 : Math.max(insets.bottom, 24),
                transform: [{ translateY }],
              },
            ]}
            {...panHandlers}
          >
            <View style={styles.grab} />

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetScroll}
            >
              <View style={styles.sheetHead}>
                <TextoMinimal
                  peso="semi"
                  size={28}
                  style={styles.sheetTitle}
                  accessibilityRole="header"
                >
                  Agendar
                </TextoMinimal>
                {subtituloSheet ? (
                  <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.sheetSub} numberOfLines={2}>
                    {subtituloSheet}
                  </TextoMinimal>
                ) : null}
              </View>

              {/* Mes + navegación a fechas más lejanas */}
              <View style={styles.mesRow}>
                <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado}>
                  {mesLabel}
                </TextoMinimal>
                <View style={styles.mesNav}>
                  <Pressable
                    onPress={() => {
                      haptics.seleccion();
                      setPaginaSemana((p) => Math.max(0, p - 1));
                    }}
                    disabled={paginaSemana === 0}
                    style={[styles.mesBtn, paginaSemana === 0 && styles.mesBtnOff]}
                    accessibilityRole="button"
                    accessibilityLabel="Semana anterior"
                    testID="agendar-minimal-semana-ant"
                  >
                    <ChevronLeft size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      haptics.seleccion();
                      setPaginaSemana((p) => p + 1);
                    }}
                    style={styles.mesBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Siguientes días"
                    testID="agendar-minimal-semana-sig"
                  >
                    <ChevronRight size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  </Pressable>
                </View>
              </View>

              {/* 6 días (v1 .days) */}
              <View style={[styles.days, estrecha && styles.daysEstrecha]}>
                {diasVentana.map((d) => {
                  const activo = d.iso === fecha;
                  return (
                    <Pressable
                      key={d.iso}
                      onPress={() => {
                        haptics.seleccion();
                        setFecha(d.iso);
                      }}
                      style={[
                        styles.day,
                        activo && styles.dayOn,
                        !d.disponible && !activo && styles.dayDim,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${d.diaSemana} ${d.numero} de ${d.mes}`}
                      accessibilityState={{ selected: activo }}
                      testID={`agendar-minimal-dia-${d.iso}`}
                    >
                      <TextoMinimal size={12} color={activo ? '#3A3A40' : MINIMAL.servicio}>
                        {d.diaSemana}
                      </TextoMinimal>
                      <TextoMinimal peso="semi" size={estrecha ? 17 : 19} color={activo ? MINIMAL.sobreBlanco : MINIMAL.tinta}>
                        {d.numero}
                      </TextoMinimal>
                    </Pressable>
                  );
                })}
              </View>

              {/* Mecánico compacto solo si el taller tiene equipo */}
              {mecanicos.length > 0 ? (
                <View style={styles.mecBloque}>
                  <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado} style={styles.shL}>
                    Mecánico
                  </TextoMinimal>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mecRow}>
                    <Pressable
                      onPress={() => {
                        haptics.seleccion();
                        setMecanicoId(TALLER);
                      }}
                      style={[styles.mecChip, (mecanicoId == null || mecanicoId === TALLER) && styles.mecChipOn]}
                      accessibilityRole="button"
                    >
                      <TextoMinimal
                        peso="medio"
                        size={14}
                        color={(mecanicoId == null || mecanicoId === TALLER) ? MINIMAL.sobreBlanco : MINIMAL.secundario}
                      >
                        Cualquiera
                      </TextoMinimal>
                    </Pressable>
                    {mecanicos.map((m) => {
                      const on = mecanicoId === m.id;
                      return (
                        <Pressable
                          key={m.id}
                          onPress={() => {
                            haptics.seleccion();
                            setMecanicoId(m.id);
                          }}
                          style={[styles.mecChip, on && styles.mecChipOn]}
                          accessibilityRole="button"
                        >
                          <TextoMinimal peso="medio" size={14} color={on ? MINIMAL.sobreBlanco : MINIMAL.secundario}>
                            {m.nombre}
                          </TextoMinimal>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              {/* Hora + duración compacta */}
              <View style={styles.horaHeader}>
                <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado}>
                  Hora
                </TextoMinimal>
                <Pressable
                  onPress={() => {
                    haptics.seleccion();
                    const idx = DURACIONES.indexOf(duracion as (typeof DURACIONES)[number]);
                    const next = DURACIONES[(idx + 1) % DURACIONES.length];
                    setDuracion(next);
                  }}
                  style={styles.durChip}
                  accessibilityRole="button"
                  accessibilityLabel={`Duración ${duracion} minutos`}
                  testID="agendar-minimal-duracion"
                >
                  <TextoMinimal size={13} color={MINIMAL.secundario}>
                    {duracion} min
                  </TextoMinimal>
                </Pressable>
              </View>

              {cargandoHoras ? (
                <View style={styles.horasLoading}>
                  <ActivityIndicator color={MINIMAL.tinta} />
                </View>
              ) : bloques.length === 0 ? (
                <View style={styles.sinHoras}>
                  <TextoMinimal size={14} color={MINIMAL.servicio}>
                    No hay horas disponibles este día. Prueba otra fecha.
                  </TextoMinimal>
                </View>
              ) : (
                <View style={styles.hoursGrid}>
                  {bloques.map((b) => {
                    const activo = horaSeleccionada === b.hora;
                    return (
                      <Pressable
                        key={b.hora}
                        onPress={() => {
                          haptics.seleccion();
                          setHoraSeleccionada(b.hora);
                        }}
                        disabled={b.ocupada}
                        style={[
                          styles.hr,
                          activo && styles.hrOn,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={b.ocupada ? `${b.hora}, ocupada` : b.hora}
                        accessibilityState={{ selected: activo, disabled: b.ocupada }}
                        testID={`agendar-minimal-hora-${b.hora}`}
                      >
                        <TextoMinimal
                          peso={activo ? 'semi' : 'medio'}
                          size={16}
                          color={
                            activo
                              ? MINIMAL.sobreBlanco
                              : b.ocupada
                                ? '#55555B'
                                : MINIMAL.tinta
                          }
                          style={[styles.tabular, b.ocupada && styles.hrOffText]}
                        >
                          {b.hora}
                        </TextoMinimal>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {horaSeleccionada ? (
                <TextoMinimal size={12.5} color={MINIMAL.apagado} style={styles.rangoNota}>
                  Bloque estimado: {horaSeleccionada} – {sumarMinutosAHora(horaSeleccionada, duracion)}
                </TextoMinimal>
              ) : null}
            </ScrollView>

            <View style={styles.sheetFooter}>
              <Pressable
                onPress={() => void confirmar()}
                disabled={!fecha || !horaSeleccionada || guardando}
                style={[styles.btnPri, (!fecha || !horaSeleccionada || guardando) && styles.btnDisabled]}
                accessibilityRole="button"
                accessibilityLabel={etiquetaBotonConfirmar(fecha, horaSeleccionada)}
                testID="agendar-minimal-confirmar"
              >
                {guardando ? (
                  <ActivityIndicator color={MINIMAL.sobreBlanco} />
                ) : (
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco} numberOfLines={1}>
                    {etiquetaBotonConfirmar(fecha, horaSeleccionada)}
                  </TextoMinimal>
                )}
              </Pressable>

              {resolvedCitaId && onAbrirAgendaCompleta ? (
                <Pressable
                  onPress={() => {
                    cerrarTodo();
                    onAbrirAgendaCompleta(resolvedCitaId);
                  }}
                  style={styles.linkCompleta}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir agenda completa"
                  testID="agendar-minimal-completa"
                >
                  <TextoMinimal peso="medio" size={14} color={MINIMAL.apagado}>
                    Abrir agenda completa
                  </TextoMinimal>
                </Pressable>
              ) : null}
            </View>
          </Animated.View>
        </View>
      </FuenteMinimalContext.Provider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    minWidth: 0,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  overlayDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: '#16161A',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '88%',
    width: '100%',
  },
  sheetEstrecha: {
    paddingHorizontal: 14,
  },
  daysEstrecha: {
    gap: 4,
  },
  sheetDesktop: {
    borderRadius: 32,
    borderWidth: 1,
    maxWidth: 460,
    maxHeight: '86%',
  },
  grab: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#4A4A50',
    alignSelf: 'center',
    marginBottom: 18,
  },
  sheetScroll: {
    paddingBottom: 12,
  },
  sheetHead: {
    paddingHorizontal: 2,
  },
  sheetTitle: {
    letterSpacing: -0.7,
    lineHeight: 34,
  },
  sheetSub: {
    marginTop: 6,
    lineHeight: 20,
  },
  mesRow: {
    marginTop: 20,
    marginBottom: 8,
    paddingLeft: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mesNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mesBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mesBtnOff: {
    opacity: 0.3,
  },
  days: {
    flexDirection: 'row',
    gap: 8,
  },
  day: {
    flex: 1,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dayOn: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
  dayDim: {
    opacity: 0.45,
  },
  mecBloque: {
    marginTop: 14,
  },
  shL: {
    marginBottom: 8,
    marginLeft: 4,
  },
  mecRow: {
    gap: 8,
  },
  mecChip: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mecChipOn: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
  horaHeader: {
    marginTop: 18,
    marginBottom: 10,
    paddingLeft: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  durChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  horasLoading: {
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sinHoras: {
    paddingVertical: 18,
    paddingHorizontal: 4,
  },
  hoursGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  hr: {
    width: '31%',
    flexGrow: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E1E22',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hrOn: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
  hrOffText: {
    textDecorationLine: 'line-through',
  },
  rangoNota: {
    marginTop: 4,
    marginLeft: 4,
  },
  sheetFooter: {
    paddingTop: 10,
    gap: 4,
  },
  btnPri: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINIMAL.blanco,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  btnSec: {
    height: 56,
    borderRadius: 28,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  linkCompleta: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  // Pantalla 09: Agendada
  doneScreen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  doneCol: {
    flex: 1,
    width: '100%',
  },
  doneColAncha: {
    maxWidth: 520,
    alignSelf: 'center',
    paddingVertical: 16,
  },
  doneTopBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  spacer44: {
    width: 44,
    height: 44,
  },
  doneScroll: {
    paddingBottom: 24,
  },
  doneIc: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 42,
    marginBottom: 22,
  },
  doneTitle: {
    textAlign: 'center',
    letterSpacing: -1.08,
  },
  doneSub: {
    textAlign: 'center',
    marginTop: 10,
  },
  tl: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 22,
    paddingHorizontal: 28,
  },
  tlEstrecha: {
    paddingHorizontal: 14,
  },
  tlItem: {
    width: 64,
    alignItems: 'center',
    gap: 8,
  },
  tlItemEstrecha: {
    width: 56,
  },
  tlDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#3A3A40',
    backgroundColor: MINIMAL.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tlDotHecho: {
    backgroundColor: MINIMAL.tinta,
    borderColor: MINIMAL.tinta,
  },
  tlDotActual: {
    borderColor: MINIMAL.tinta,
  },
  tlInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: MINIMAL.tinta,
  },
  tlLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: '#2E2E33',
    marginTop: 10,
  },
  dcard: {
    marginTop: 34,
    marginHorizontal: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 24,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  qcTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cli: {
    flexShrink: 1,
    textAlign: 'right',
  },
  qcVeh: {
    marginTop: 12,
    letterSpacing: -0.3,
  },
  dsep: {
    height: 8,
  },
  drow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  drowVal: {
    flexShrink: 1,
    textAlign: 'right',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  doneCtas: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 10,
  },
});
