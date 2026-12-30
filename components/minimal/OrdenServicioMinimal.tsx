import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import {
  Check,
  ChevronLeft,
  Ellipsis,
  FileText,
  ListChecks,
  MessageCircle,
  Phone,
  Plus,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Wrench,
  X,
  XCircle,
} from 'lucide-react-native';
import {
  BotonIconoMinimal,
  EstadoPildora,
  FuenteMinimalContext,
  PlacaPatente,
  TextoMinimal,
} from '@/components/minimal/base';
import { DesgloseCotizacionMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL, type TonoEstadoMinimal } from '@/components/minimal/tokens';
import { useVerMontos } from '@/hooks/useVerMontos';
import type { CitaAgendaPersonal } from '@/services/agendaProveedorService';
import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { checklistService, type ChecklistInstance } from '@/services/checklistService';
import { registrarCobro } from '@/services/cajaTallerService';
import type { CobroVista } from '@/utils/cobroTrabajo';
import { desglosePrecioCotizacion } from '@/utils/desgloseCotizacionMinimal';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { haptics } from '@/utils/haptics';
import {
  etapaDeCita,
  fuenteDesgloseDesdeCita,
  tiempoEnEtapaCita,
  vehiculoCompletoCita,
} from '@/utils/tableroTallerMinimal';

export type OrdenServicioMinimalProps = {
  cita: CitaAgendaPersonal;
  cotizacionOrigen?: CotizacionCanal | null;
  cobroCita: CobroVista;
  procesando: boolean;
  iniciandoChecklist: boolean;
  horarioPorConfirmar: boolean;
  puedeIniciarServicio: boolean;
  puedeContinuarChecklist: boolean;
  checklistPendienteSupervisor: boolean;
  checklistPendienteFirmaCliente: boolean;
  puedeFirmarSupervisor: boolean;
  permitirAgregarHallazgo: boolean;
  permitirEditarCita: boolean;
  puedeCancelarCita: boolean;
  permitirEliminarCita: boolean;
  onVolver: () => void;
  onIniciarServicio: () => void;
  onContinuarChecklist: () => void;
  onFirmarSupervisor: () => void;
  onCompletar: () => void;
  onConfirmarHorario: () => void;
  onCancelar: () => void;
  onEliminar: () => void;
  onAsignarTecnico: () => void;
  onEditarCliente: () => void;
  onVerResumenTrabajo: () => void;
  onVerCotizacion?: () => void;
  onReportarExtra?: () => void;
  onAbrirAdicional?: (cotizacionId: number, citaHijaId?: number | null) => void;
  onAbrirChat?: () => void;
  onLlamar?: () => void;
  onCopiarInforme?: (url: string) => void;
  onAbrirVistaClasica: () => void;
  onCobroRegistrado: () => void;
};

type ItemListaServicio = {
  id: string;
  titulo: string;
  subtitulo: string;
  estado: 'listo' | 'curso' | 'pendiente';
};

function fechaHoyIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function OrdenServicioMinimal({
  cita,
  cotizacionOrigen,
  cobroCita,
  procesando,
  iniciandoChecklist,
  horarioPorConfirmar,
  puedeIniciarServicio,
  puedeContinuarChecklist,
  checklistPendienteSupervisor,
  checklistPendienteFirmaCliente,
  puedeFirmarSupervisor,
  permitirAgregarHallazgo,
  permitirEditarCita,
  puedeCancelarCita,
  permitirEliminarCita,
  onVolver,
  onIniciarServicio,
  onContinuarChecklist,
  onFirmarSupervisor,
  onCompletar,
  onConfirmarHorario,
  onCancelar,
  onEliminar,
  onAsignarTecnico,
  onEditarCliente,
  onVerResumenTrabajo,
  onVerCotizacion,
  onReportarExtra,
  onAbrirAdicional,
  onAbrirChat,
  onLlamar,
  onCopiarInforme,
  onAbrirVistaClasica,
  onCobroRegistrado,
}: OrdenServicioMinimalProps) {
  const interCargada = useFuenteMinimal();
  const reducir = useReducedMotion();
  const insets = useSafeAreaInsets();
  const verMontos = useVerMontos();

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [checklist, setChecklist] = useState<ChecklistInstance | null>(null);
  const [mostrarTodosItems, setMostrarTodosItems] = useState(false);
  const [avisoEnviado, setAvisoEnviado] = useState(Boolean(cita.informe_publico_url));
  const [cobroSheetAbierto, setCobroSheetAbierto] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [cobradoLocal, setCobradoLocal] = useState(false);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    if (!cita.checklist_id) {
      setChecklist(null);
      return;
    }
    void checklistService.getInstance(cita.checklist_id).then((res) => {
      if (activo && res.success && res.data) setChecklist(res.data);
    });
    return () => {
      activo = false;
    };
  }, [cita.checklist_id, cita.checklist_items_completados, cita.checklist_estado]);

  const { etapa, motivoEspera } = useMemo(() => etapaDeCita(cita), [cita]);
  const esCancelada = cita.estado === 'cancelada';
  const esListo = !esCancelada && etapa === 'listo';
  const tiempo = useMemo(() => tiempoEnEtapaCita(cita, etapa), [cita, etapa]);
  const vehiculo = useMemo(() => vehiculoCompletoCita(cita), [cita]);
  const patente = (cita.detalle?.vehiculo_patente || '').trim().toUpperCase();
  const folio = cita.numero_publico?.trim() || String(cita.id);

  const fuenteDesglose = useMemo(
    () => fuenteDesgloseDesdeCita(cita, cotizacionOrigen),
    [cita, cotizacionOrigen],
  );
  const desglose = useMemo(
    () => (fuenteDesglose ? desglosePrecioCotizacion(fuenteDesglose) : null),
    [fuenteDesglose],
  );
  const totalCobrar = desglose?.total ?? (cita.resumen_economico?.total_visita_clp ?? cita.resumen_economico?.total_clp ?? 0);
  const yaCobrado = cobradoLocal || cobroCita.cobro === 'pagado' || cobroCita.cobro === 'pagado_fuente';

  // Ítems del checklist o servicios programados
  const itemsLista: ItemListaServicio[] = useMemo(() => {
    const resp = checklist?.respuestas ?? [];
    if (resp.length > 0) {
      let primerPendienteVisto = false;
      return resp.map((r, idx) => {
        const completado = Boolean(r.completado);
        let estado: ItemListaServicio['estado'] = 'pendiente';
        if (completado) {
          estado = 'listo';
        } else if (!primerPendienteVisto && etapa === 'en_trabajo') {
          primerPendienteVisto = true;
          estado = 'curso';
        }
        return {
          id: String(r.id || r.item_template || idx),
          titulo: r.item_template_info?.pregunta_texto || `Paso ${idx + 1}`,
          subtitulo: completado
            ? ((r.respuesta_texto || '').trim() || 'Completado')
            : estado === 'curso'
              ? 'En curso'
              : 'Pendiente',
          estado,
        };
      });
    }
    const lineas = cita.resumen_economico?.servicios_lineas ?? [];
    if (lineas.length > 0) {
      return lineas.map((l, i) => ({
        id: `srv-${i}`,
        titulo: l.nombre || 'Servicio',
        subtitulo: etapa === 'en_trabajo' && i === 0 ? 'En curso' : 'Pendiente',
        estado: etapa === 'en_trabajo' && i === 0 ? 'curso' : 'pendiente',
      }));
    }
    const nombre = cita.detalle?.servicio_nombre_resuelto || cita.detalle?.servicio_nombre || 'Servicio en taller';
    return [
      {
        id: 'srv-unico',
        titulo: nombre,
        subtitulo: etapa === 'en_trabajo' ? 'En curso' : 'Pendiente',
        estado: etapa === 'en_trabajo' ? 'curso' : 'pendiente',
      },
    ];
  }, [checklist, cita, etapa]);

  const fotosChecklist = useMemo(() => {
    const out: Array<{ id: string; url: string }> = [];
    for (const r of checklist?.respuestas ?? []) {
      for (const f of r.fotos ?? []) {
        const url = f.imagen_url || f.imagen;
        if (url) out.push({ id: String(f.id || out.length), url });
      }
    }
    return out;
  }, [checklist]);

  const extras = cita.cotizaciones_adicionales ?? [];

  const estadoHeader = useMemo((): { titulo: string; pildora: string; tono: TonoEstadoMinimal } => {
    if (esCancelada) return { titulo: 'Cancelada', pildora: 'Cancelada', tono: 'rechazada' };
    if (esListo) return { titulo: 'Auto listo', pildora: yaCobrado ? 'Cobrado' : 'Listo', tono: 'ok' };
    if (etapa === 'esperando') {
      return {
        titulo: 'Esperando',
        pildora: motivoEspera || 'Esperando',
        tono: 'parcial',
      };
    }
    if (etapa === 'en_trabajo') return { titulo: 'En trabajo', pildora: 'En curso', tono: 'enviada' };
    return { titulo: 'Recibido', pildora: 'Recibido', tono: 'borrador' };
  }, [esCancelada, esListo, etapa, motivoEspera, yaCobrado]);

  const abrirWhatsAppAviso = useCallback(() => {
    haptics.ligero();
    const tel = (cita.detalle?.cliente_telefono || '').replace(/\D/g, '');
    const nombre = cita.detalle?.cliente_nombre?.trim();
    const saludo = nombre ? `Hola ${nombre}, ` : 'Hola, ';
    const base = `${saludo}tu ${vehiculo} ya está listo en el taller.`;
    const conLink = cita.informe_publico_url
      ? `${base} Puedes ver y firmar el informe aquí: ${cita.informe_publico_url}`
      : base;
    if (tel) {
      setAvisoEnviado(true);
      void Linking.openURL(`https://wa.me/${tel}?text=${encodeURIComponent(conLink)}`);
      return;
    }
    if (cita.informe_publico_url && onCopiarInforme) {
      setAvisoEnviado(true);
      onCopiarInforme(cita.informe_publico_url);
    }
  }, [cita, vehiculo, onCopiarInforme]);

  const confirmarCobro = useCallback(async () => {
    if (cobrando || totalCobrar <= 0) return;
    setErrorCobro(null);
    setCobrando(true);
    try {
      const clave = `cita-${cita.id}-cobro-${Math.round(totalCobrar)}-${fechaHoyIso()}`;
      await registrarCobro(
        {
          ancla_tipo: 'cita',
          ancla_id: String(cita.id),
          tipo: 'entrada',
          componente: 'total',
          monto_clp: Math.round(totalCobrar),
          fecha_efectiva: fechaHoyIso(),
          movimiento_origen_id: null,
          motivo: `Cobro orden N.º ${folio}`,
          confirmar_sobrepago: false,
        },
        clave,
      );
      haptics.exito();
      setCobradoLocal(true);
      setCobroSheetAbierto(false);
      onCobroRegistrado();
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message || 'No se pudo registrar el cobro. Intenta nuevamente.';
      setErrorCobro(msg);
    } finally {
      setCobrando(false);
    }
  }, [cobrando, totalCobrar, cita.id, folio, onCobroRegistrado]);

  // CTA principal único blanco
  const ctaPrincipal = useMemo((): { etiqueta: string; onPress: () => void; testID: string; ocupado?: boolean } | null => {
    if (esCancelada) return null;
    if (esListo) {
      if (verMontos && !yaCobrado && totalCobrar > 0) {
        return {
          etiqueta: `Cobrar ${formatearMontoCLP(totalCobrar)}`,
          onPress: () => {
            haptics.ligero();
            setErrorCobro(null);
            setCobroSheetAbierto(true);
          },
          testID: 'orden-minimal-cta-cobrar',
        };
      }
      if (cita.estado === 'activa') {
        return {
          etiqueta: 'Marcar como entregada',
          onPress: onCompletar,
          testID: 'orden-minimal-cta-completar',
          ocupado: procesando,
        };
      }
      if (cita.checklist_id) {
        return {
          etiqueta: 'Ver resumen del trabajo',
          onPress: onVerResumenTrabajo,
          testID: 'orden-minimal-cta-resumen',
        };
      }
      return null;
    }

    if (horarioPorConfirmar && permitirEditarCita) {
      return {
        etiqueta: 'Confirmar horario',
        onPress: onConfirmarHorario,
        testID: 'orden-minimal-cta-horario',
      };
    }
    if (checklistPendienteSupervisor && puedeFirmarSupervisor) {
      return {
        etiqueta: 'Revisar y firmar',
        onPress: onFirmarSupervisor,
        testID: 'orden-minimal-cta-supervisor',
      };
    }
    if (checklistPendienteFirmaCliente && cita.informe_publico_url) {
      return {
        etiqueta: 'Enviar informe por WhatsApp',
        onPress: abrirWhatsAppAviso,
        testID: 'orden-minimal-cta-informe',
      };
    }
    if (puedeIniciarServicio) {
      return {
        etiqueta: 'Iniciar trabajo',
        onPress: onIniciarServicio,
        testID: 'orden-minimal-cta-iniciar',
        ocupado: iniciandoChecklist,
      };
    }
    if (puedeContinuarChecklist) {
      const pendiente = itemsLista.find((i) => i.estado === 'curso' || i.estado === 'pendiente');
      return {
        etiqueta: pendiente ? `Continuar · ${pendiente.titulo}` : 'Continuar checklist',
        onPress: onContinuarChecklist,
        testID: 'orden-minimal-cta-checklist',
      };
    }
    if (cita.estado === 'activa' && !cita.tiene_checklist) {
      return {
        etiqueta: 'Marcar auto listo',
        onPress: onCompletar,
        testID: 'orden-minimal-cta-completar',
        ocupado: procesando,
      };
    }
    return null;
  }, [
    esCancelada,
    esListo,
    verMontos,
    yaCobrado,
    totalCobrar,
    cita.estado,
    cita.checklist_id,
    cita.informe_publico_url,
    cita.tiene_checklist,
    horarioPorConfirmar,
    permitirEditarCita,
    checklistPendienteSupervisor,
    puedeFirmarSupervisor,
    checklistPendienteFirmaCliente,
    puedeIniciarServicio,
    iniciandoChecklist,
    puedeContinuarChecklist,
    itemsLista,
    procesando,
    onCompletar,
    onVerResumenTrabajo,
    onConfirmarHorario,
    onFirmarSupervisor,
    abrirWhatsAppAviso,
    onIniciarServicio,
    onContinuarChecklist,
  ]);

  const itemsVisibles = mostrarTodosItems ? itemsLista : itemsLista.slice(0, 4);

  return (
    <FuenteMinimalContext.Provider value={interCargada}>
      <View style={styles.screen} testID="orden-servicio-minimal">
        {/* Barra superior */}
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
          <BotonIconoMinimal
            onPress={onVolver}
            label="Volver"
            testID="orden-minimal-volver"
          >
            <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
          </BotonIconoMinimal>

          <TextoMinimal peso="medio" size={16} color={MINIMAL.secundario} numberOfLines={1}>
            {`Orden N.º ${folio}`}
          </TextoMinimal>

          <BotonIconoMinimal
            onPress={() => {
              haptics.seleccion();
              setMenuAbierto(true);
            }}
            label="Más opciones de la orden"
            testID="orden-minimal-opciones"
          >
            <Ellipsis size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
          </BotonIconoMinimal>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: ctaPrincipal ? 132 : 48 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.contenedor}>
            {/* Píldora del vehículo (vista en curso) */}
            {!esListo ? (
              <View style={styles.vehiculoPill}>
                {patente ? <PlacaPatente texto={patente} /> : null}
                <TextoMinimal size={14} color={MINIMAL.secundario} numberOfLines={1} style={styles.flex}>
                  {tiempo ? `${vehiculo} · ${tiempo}` : vehiculo}
                </TextoMinimal>
              </View>
            ) : null}

            {/* Estado grande + píldora */}
            <View style={styles.estadoRow}>
              <TextoMinimal peso="semi" size={32} style={styles.estadoTitulo} testID="orden-minimal-estado-titulo">
                {estadoHeader.titulo}
              </TextoMinimal>
              <EstadoPildora etiqueta={estadoHeader.pildora} tono={estadoHeader.tono} />
            </View>

            {esListo ? (
              <TextoMinimal size={15} color={MINIMAL.tenue} style={styles.subVehiculo}>
                {patente ? `${vehiculo} · ${patente}` : vehiculo}
              </TextoMinimal>
            ) : null}

            {/* === VISTA 06: AUTO LISTO / COBRO === */}
            {esListo ? (
              <Animated.View entering={reducir ? undefined : FadeIn.duration(220)} style={styles.bloqueCol}>
                {/* Tarjeta aviso WhatsApp */}
                <Pressable
                  onPress={abrirWhatsAppAviso}
                  style={({ pressed }) => [styles.cardRow, pressed && styles.presionado]}
                  accessibilityRole="button"
                  accessibilityLabel={avisoEnviado ? 'Reenviar aviso por WhatsApp' : 'Avisar al cliente por WhatsApp'}
                  testID="orden-minimal-aviso-whatsapp"
                >
                  <View style={styles.waBadge}>
                    <MessageCircle size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  </View>
                  <View style={styles.flex}>
                    <TextoMinimal peso="medio" size={16}>
                      {avisoEnviado ? 'Aviso enviado por WhatsApp' : 'Avisar por WhatsApp'}
                    </TextoMinimal>
                    <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.subRow}>
                      {avisoEnviado ? 'Cliente avisado · toca para reenviar' : 'Enviar aviso de retiro al cliente'}
                    </TextoMinimal>
                  </View>
                  <EstadoPildora
                    etiqueta={avisoEnviado ? 'Enviado' : 'Avisar'}
                    tono={avisoEnviado ? 'ok' : 'enviada'}
                  />
                </Pressable>

                {/* Desglose reutilizando DesgloseCotizacionMinimal */}
                <View style={styles.card} testID="orden-minimal-desglose-card">
                  {verMontos && fuenteDesglose ? (
                    <DesgloseCotizacionMinimal
                      cotizacion={fuenteDesglose}
                      testID="orden-minimal-desglose"
                    />
                  ) : !verMontos ? (
                    <TextoMinimal size={14} color={MINIMAL.apagado}>
                      Montos visibles solo con permiso de finanzas
                    </TextoMinimal>
                  ) : (
                    <TextoMinimal size={14} color={MINIMAL.apagado}>
                      Esta orden no tiene montos registrados.
                    </TextoMinimal>
                  )}
                </View>

                {yaCobrado && verMontos ? (
                  <View style={styles.cobradoCard} testID="orden-minimal-cobrado-ok">
                    <EstadoPildora etiqueta="Cobro registrado" tono="ok" />
                    <TextoMinimal size={14} color={MINIMAL.tenue}>
                      El ingreso quedó registrado en la caja del taller.
                    </TextoMinimal>
                  </View>
                ) : null}
              </Animated.View>
            ) : (
              /* === VISTA 05: ORDEN EN CURSO === */
              <Animated.View entering={reducir ? undefined : FadeIn.duration(220)} style={styles.bloqueCol}>
                {/* Checklist de servicios */}
                <View style={styles.card} testID="orden-minimal-checklist-card">
                  {itemsVisibles.map((item, idx) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        haptics.ligero();
                        if (puedeContinuarChecklist) onContinuarChecklist();
                        else if (puedeIniciarServicio) onIniciarServicio();
                      }}
                      style={({ pressed }) => [
                        styles.checkRow,
                        idx > 0 && styles.checkRowBorder,
                        pressed && styles.presionado,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.titulo}, ${item.subtitulo}`}
                    >
                      <View style={[styles.checkBox, item.estado === 'listo' && styles.checkBoxDone]}>
                        {item.estado === 'listo' ? (
                          <Check size={14} color={MINIMAL.sobreBlanco} strokeWidth={2.4} />
                        ) : null}
                      </View>
                      <View style={styles.flex}>
                        <TextoMinimal peso="medio" size={16} numberOfLines={2}>
                          {item.titulo}
                        </TextoMinimal>
                        <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1} style={styles.subRow}>
                          {item.subtitulo}
                        </TextoMinimal>
                      </View>
                      <EstadoPildora
                        etiqueta={
                          item.estado === 'listo'
                            ? 'Listo'
                            : item.estado === 'curso'
                              ? 'En curso'
                              : 'Pendiente'
                        }
                        tono={
                          item.estado === 'listo'
                            ? 'ok'
                            : item.estado === 'curso'
                              ? 'enviada'
                              : 'borrador'
                        }
                      />
                    </Pressable>
                  ))}

                  {itemsLista.length > 4 ? (
                    <Pressable
                      onPress={() => {
                        haptics.seleccion();
                        setMostrarTodosItems((v) => !v);
                      }}
                      style={styles.verMasBtn}
                      accessibilityRole="button"
                      accessibilityLabel={mostrarTodosItems ? 'Ver menos pasos' : `Ver los ${itemsLista.length} pasos`}
                    >
                      <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                        {mostrarTodosItems ? 'Ver menos' : `Ver todos (${itemsLista.length})`}
                      </TextoMinimal>
                    </Pressable>
                  ) : null}
                </View>

                {/* Fotos */}
                <View style={styles.fotosBloque}>
                  <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue}>
                    Fotos
                  </TextoMinimal>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fotosRow}>
                    {fotosChecklist.map((foto) => (
                      <Pressable
                        key={foto.id}
                        onPress={() => {
                          haptics.ligero();
                          if (puedeContinuarChecklist) onContinuarChecklist();
                          else if (cita.checklist_id) onVerResumenTrabajo();
                        }}
                        style={styles.fotoThumbWrap}
                        accessibilityRole="button"
                        accessibilityLabel="Ver foto del servicio"
                      >
                        <Image source={{ uri: foto.url }} style={styles.fotoThumb} />
                      </Pressable>
                    ))}
                    <Pressable
                      onPress={() => {
                        haptics.ligero();
                        if (puedeContinuarChecklist) onContinuarChecklist();
                        else if (puedeIniciarServicio) onIniciarServicio();
                      }}
                      style={({ pressed }) => [styles.fotoAddBtn, pressed && styles.presionado]}
                      accessibilityRole="button"
                      accessibilityLabel="Agregar foto"
                      testID="orden-minimal-agregar-foto"
                    >
                      <Plus size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
                    </Pressable>
                  </ScrollView>
                </View>

                {/* Trabajos extra existentes */}
                {extras.length > 0 ? (
                  <View style={styles.card} testID="orden-minimal-extras-card">
                    <TextoMinimal peso="medio" size={13} color={MINIMAL.apagado} style={styles.extrasHeader}>
                      Trabajos adicionales
                    </TextoMinimal>
                    {extras.map((ex, idx) => (
                      <Pressable
                        key={ex.id}
                        onPress={() => onAbrirAdicional?.(ex.id, ex.cita_hija_id)}
                        style={({ pressed }) => [
                          styles.extraRow,
                          idx > 0 && styles.checkRowBorder,
                          pressed && styles.presionado,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Trabajo adicional ${ex.servicio_nombre}`}
                      >
                        <View style={styles.flex}>
                          <TextoMinimal peso="medio" size={15} numberOfLines={1}>
                            {ex.servicio_nombre || 'Trabajo adicional'}
                          </TextoMinimal>
                          {ex.motivo_servicio_adicional ? (
                            <TextoMinimal size={13} color={MINIMAL.tenue} numberOfLines={1}>
                              {ex.motivo_servicio_adicional}
                            </TextoMinimal>
                          ) : null}
                        </View>
                        {verMontos && ex.total_clp > 0 ? (
                          <TextoMinimal peso="medio" size={15} style={styles.tabular}>
                            {formatearMontoCLP(ex.total_clp)}
                          </TextoMinimal>
                        ) : null}
                        <EstadoPildora
                          etiqueta={
                            ex.estado === 'aceptada'
                              ? 'Aprobado'
                              : ex.estado === 'rechazada'
                                ? 'Rechazado'
                                : 'Pendiente'
                          }
                          tono={
                            ex.estado === 'aceptada'
                              ? 'ok'
                              : ex.estado === 'rechazada'
                                ? 'rechazada'
                                : 'parcial'
                          }
                        />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* + Reportar un trabajo extra */}
                {permitirAgregarHallazgo && onReportarExtra ? (
                  <Pressable
                    onPress={() => {
                      haptics.ligero();
                      onReportarExtra();
                    }}
                    style={({ pressed }) => [styles.reportarExtraBtn, pressed && styles.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Reportar un trabajo extra"
                    testID="orden-minimal-reportar-extra"
                  >
                    <Plus size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16}>
                      Reportar un trabajo extra
                    </TextoMinimal>
                  </Pressable>
                ) : null}

                {/* Desglose colapsado reutilizando DesgloseCotizacionMinimal */}
                {verMontos && fuenteDesglose ? (
                  <View style={styles.card}>
                    <DesgloseCotizacionMinimal
                      cotizacion={fuenteDesglose}
                      testID="orden-minimal-desglose"
                    />
                  </View>
                ) : null}
              </Animated.View>
            )}
          </View>
        </ScrollView>

        {/* Botón principal único blanco */}
        {ctaPrincipal ? (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Pressable
              onPress={ctaPrincipal.onPress}
              disabled={ctaPrincipal.ocupado}
              style={({ pressed }) => [
                styles.ctaBlanco,
                pressed && styles.presionado,
                ctaPrincipal.ocupado && styles.deshabilitado,
              ]}
              accessibilityRole="button"
              accessibilityLabel={ctaPrincipal.etiqueta}
              testID={ctaPrincipal.testID}
            >
              {ctaPrincipal.ocupado ? (
                <ActivityIndicator color={MINIMAL.sobreBlanco} />
              ) : (
                <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco} numberOfLines={1}>
                  {ctaPrincipal.etiqueta}
                </TextoMinimal>
              )}
            </Pressable>
          </View>
        ) : null}

        {/* Hoja inferior ··· (acciones secundarias — cero pérdida de funciones) */}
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
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]} testID="orden-minimal-sheet">
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <TextoMinimal peso="semi" size={18}>Opciones de la orden</TextoMinimal>
                <Pressable
                  onPress={() => setMenuAbierto(false)}
                  style={styles.sheetCerrar}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar"
                >
                  <X size={18} color={MINIMAL.tenue} strokeWidth={1.8} />
                </Pressable>
              </View>

              {onVerCotizacion ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onVerCotizacion();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Ver cotización"
                >
                  <FileText size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16}>Ver cotización</TextoMinimal>
                </Pressable>
              ) : null}

              {cita.checklist_id ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onVerResumenTrabajo();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Ver resumen del trabajo"
                >
                  <ListChecks size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16}>Ver resumen del trabajo</TextoMinimal>
                </Pressable>
              ) : null}

              {permitirEditarCita ? (
                <>
                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      onAsignarTecnico();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel={cita.miembro_taller ? 'Reasignar técnico' : 'Asignar técnico'}
                  >
                    <Wrench size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16}>
                      {cita.miembro_taller ? 'Reasignar técnico' : 'Asignar técnico'}
                    </TextoMinimal>
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      setMenuAbierto(false);
                      onEditarCliente();
                    }}
                    style={styles.sheetItem}
                    accessibilityRole="button"
                    accessibilityLabel="Editar datos del cliente"
                  >
                    <UserRound size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                    <TextoMinimal peso="medio" size={16}>Editar datos del cliente</TextoMinimal>
                  </Pressable>
                </>
              ) : null}

              {onLlamar && cita.detalle?.cliente_telefono ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onLlamar();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Llamar al cliente"
                >
                  <Phone size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16}>Llamar al cliente</TextoMinimal>
                </Pressable>
              ) : null}

              {onAbrirChat ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onAbrirChat();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir conversación"
                >
                  <MessageCircle size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16}>Abrir conversación</TextoMinimal>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  setMenuAbierto(false);
                  onAbrirVistaClasica();
                }}
                style={styles.sheetItem}
                accessibilityRole="button"
                accessibilityLabel="Ver detalle completo"
              >
                <SlidersHorizontal size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
                <TextoMinimal peso="medio" size={16}>Ver detalle completo</TextoMinimal>
              </Pressable>

              {puedeCancelarCita ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onCancelar();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar orden"
                >
                  <XCircle size={18} color="#E58A8A" strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16} color="#E58A8A">Cancelar orden</TextoMinimal>
                </Pressable>
              ) : null}

              {permitirEliminarCita ? (
                <Pressable
                  onPress={() => {
                    setMenuAbierto(false);
                    onEliminar();
                  }}
                  style={styles.sheetItem}
                  accessibilityRole="button"
                  accessibilityLabel="Eliminar orden"
                >
                  <Trash2 size={18} color="#E58A8A" strokeWidth={1.8} />
                  <TextoMinimal peso="medio" size={16} color="#E58A8A">Eliminar orden</TextoMinimal>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Modal>

        {/* Hoja inferior de confirmación de cobro */}
        <Modal
          visible={cobroSheetAbierto}
          transparent
          animationType="fade"
          onRequestClose={() => !cobrando && setCobroSheetAbierto(false)}
        >
          <View style={styles.modalBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => !cobrando && setCobroSheetAbierto(false)}
              accessibilityRole="button"
              accessibilityLabel="Cerrar cobro"
            />
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]} testID="orden-minimal-cobro-sheet">
              <View style={styles.sheetHandle} />
              <TextoMinimal peso="semi" size={20}>Registrar cobro</TextoMinimal>
              <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.cobroSub}>
                {`Se registrará un ingreso en la caja del taller por ${formatearMontoCLP(totalCobrar)} para la orden N.º ${folio}.`}
              </TextoMinimal>
              {errorCobro ? (
                <TextoMinimal size={14} color="#E58A8A" style={styles.cobroError}>
                  {errorCobro}
                </TextoMinimal>
              ) : null}
              <View style={styles.cobroAcciones}>
                <Pressable
                  onPress={() => setCobroSheetAbierto(false)}
                  disabled={cobrando}
                  style={[styles.btnSec, cobrando && styles.deshabilitado]}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar cobro"
                >
                  <TextoMinimal peso="semi" size={16}>Cancelar</TextoMinimal>
                </Pressable>
                <Pressable
                  onPress={() => void confirmarCobro()}
                  disabled={cobrando}
                  style={[styles.btnPri, cobrando && styles.deshabilitado]}
                  accessibilityRole="button"
                  accessibilityLabel="Confirmar cobro"
                  testID="orden-minimal-confirmar-cobro"
                >
                  {cobrando ? (
                    <ActivityIndicator color={MINIMAL.sobreBlanco} />
                  ) : (
                    <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                      Confirmar cobro
                    </TextoMinimal>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  contenedor: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  vehiculoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 14,
    marginBottom: 18,
  },
  estadoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  estadoTitulo: {
    letterSpacing: -0.7,
    flexShrink: 1,
  },
  subVehiculo: {
    marginBottom: 18,
  },
  bloqueCol: {
    gap: 16,
    marginTop: 6,
  },
  card: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 68,
  },
  waBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: MINIMAL.elevado,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subRow: {
    marginTop: 2,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    minHeight: 56,
  },
  checkRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxDone: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  verMasBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
    marginTop: 4,
  },
  fotosBloque: {
    gap: 10,
  },
  fotosRow: {
    gap: 10,
    paddingRight: 8,
  },
  fotoThumbWrap: {
    width: 72,
    height: 72,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  fotoThumb: {
    width: '100%',
    height: '100%',
  },
  fotoAddBtn: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  extrasHeader: {
    marginBottom: 4,
  },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    minHeight: 48,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  reportarExtraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 16,
  },
  cobradoCard: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 16,
    gap: 8,
    alignItems: 'flex-start',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 18,
    paddingTop: 12,
    backgroundColor: 'rgba(10,10,11,0.94)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: MINIMAL.borde,
  },
  ctaBlanco: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    minHeight: 54,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  presionado: {
    opacity: 0.72,
  },
  deshabilitado: {
    opacity: 0.5,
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
  cobroSub: {
    marginTop: 8,
    lineHeight: 20,
  },
  cobroError: {
    marginTop: 10,
  },
  cobroAcciones: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  btnSec: {
    flex: 1,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: MINIMAL.accionSecundaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPri: {
    flex: 1,
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
