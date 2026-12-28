import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  BellRing,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Sparkles,
  Tag,
  TrendingUp,
  X,
  XCircle,
} from 'lucide-react-native';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import { haptics } from '@/utils/haptics';
import type {
  AccionConciliacion,
  AlertaProactivaItem,
  ConciliarCotizacionResponse,
} from '@/services/agenteIaService';

const FF = TYPOGRAPHY.fontFamily;
const SWIPE_THRESHOLD = 72;

type CategoriaMeta = {
  etiqueta: string;
  colorOscuro: string;
  colorClaro: string;
  bgOscuro: string;
  bgClaro: string;
  Icono: React.ComponentType<{ size?: number; color?: string }>;
};

const CATEGORIAS: Record<string, CategoriaMeta> = {
  conciliacion: {
    etiqueta: 'Conciliar WhatsApp',
    colorOscuro: '#FBBF24',
    colorClaro: '#B45309',
    bgOscuro: 'rgba(251, 191, 36, 0.16)',
    bgClaro: 'rgba(217, 119, 6, 0.11)',
    Icono: Clock,
  },
  repuestos_compartidos: {
    etiqueta: 'Repuestos compartidos',
    colorOscuro: AGENTE.marca,
    colorClaro: '#BE185D',
    bgOscuro: 'rgba(253, 43, 123, 0.16)',
    bgClaro: 'rgba(253, 43, 123, 0.10)',
    Icono: Layers,
  },
  especializacion: {
    etiqueta: 'Especialización',
    colorOscuro: '#A5B4FC',
    colorClaro: '#4338CA',
    bgOscuro: 'rgba(129, 140, 248, 0.16)',
    bgClaro: 'rgba(79, 70, 229, 0.10)',
    Icono: TrendingUp,
  },
  precios: {
    etiqueta: 'Precios',
    colorOscuro: '#34D399',
    colorClaro: '#047857',
    bgOscuro: 'rgba(52, 211, 153, 0.16)',
    bgClaro: 'rgba(5, 150, 105, 0.10)',
    Icono: Tag,
  },
  seguimiento: {
    etiqueta: 'Seguimiento',
    colorOscuro: '#38BDF8',
    colorClaro: '#0369A1',
    bgOscuro: 'rgba(56, 189, 248, 0.16)',
    bgClaro: 'rgba(2, 132, 199, 0.10)',
    Icono: BellRing,
  },
  operacion: {
    etiqueta: 'Operación',
    colorOscuro: '#38BDF8',
    colorClaro: '#0369A1',
    bgOscuro: 'rgba(56, 189, 248, 0.16)',
    bgClaro: 'rgba(2, 132, 199, 0.10)',
    Icono: BellRing,
  },
};

function formatearClp(valor: unknown): string {
  const num = Number(valor || 0);
  if (!Number.isFinite(num) || num <= 0) return '';
  return '$' + Math.round(num).toLocaleString('es-CL');
}

type CardProps = {
  alerta: AlertaProactivaItem;
  oscuro: boolean;
  onAccion: (prompt: string) => void;
  onDescartar: (id: string) => void;
  onConciliar?: (
    cotizacionId: number,
    alertaId: string,
    accion: AccionConciliacion,
  ) => Promise<ConciliarCotizacionResponse | void>;
};

function AlertaCard({ alerta, oscuro, onAccion, onDescartar, onConciliar }: CardProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [enviandoAccion, setEnviandoAccion] = useState<AccionConciliacion | null>(null);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);

  const meta = CATEGORIAS[alerta.categoria] || CATEGORIAS.especializacion;
  const Icono = meta.Icono;
  const colorCat = oscuro ? meta.colorOscuro : meta.colorClaro;
  const bgCat = oscuro ? meta.bgOscuro : meta.bgClaro;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gs) =>
          Math.abs(gs.dx) > 12 && Math.abs(gs.dx) > Math.abs(gs.dy) * 1.4,
        onPanResponderMove: (_evt, gs) => {
          translateX.setValue(gs.dx);
          const fade = Math.max(0.35, 1 - Math.abs(gs.dx) / 220);
          opacity.setValue(fade);
        },
        onPanResponderRelease: (_evt, gs) => {
          if (Math.abs(gs.dx) >= SWIPE_THRESHOLD) {
            const destino = gs.dx > 0 ? 280 : -280;
            haptics.medio();
            Animated.parallel([
              Animated.timing(translateX, { toValue: destino, duration: 160, useNativeDriver: true }),
              Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }),
            ]).start(() => onDescartar(alerta.id));
          } else {
            Animated.parallel([
              Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 6 }),
              Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
            ]).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.parallel([
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
          ]).start();
        },
      }),
    [alerta.id, onDescartar, opacity, translateX],
  );

  const modelos = alerta.modelos_compatibles ?? [];
  const evidencia = alerta.datos_evidencia ?? {};
  const cotizacionId =
    alerta.categoria === 'conciliacion' && typeof evidencia.cotizacion_id === 'number'
      ? evidencia.cotizacion_id
      : null;

  const clienteEv = typeof evidencia.cliente === 'string' ? evidencia.cliente : '';
  const patenteEv = typeof evidencia.patente === 'string' ? evidencia.patente : '';
  const diasEv = typeof evidencia.dias_sin_movimiento === 'number' ? evidencia.dias_sin_movimiento : null;
  const montoEv = formatearClp(evidencia.monto_clp);

  const ejecutarConciliacion = async (accion: AccionConciliacion) => {
    if (!cotizacionId || enviandoAccion) return;
    haptics.ligero();

    if (accion === 'agendado_whatsapp') {
      const promptAgenda = `La cotización #${cotizacionId} de ${clienteEv || 'este cliente'}${
        patenteEv ? ` (patente ${patenteEv})` : ''
      } se agendó por WhatsApp. Pídeme solo el día y la hora para registrarla en la agenda.`;
      onAccion(promptAgenda);
      return;
    }

    if (!onConciliar) {
      onAccion(alerta.accion_sugerida.prompt);
      return;
    }

    setEnviandoAccion(accion);
    try {
      const res = await onConciliar(cotizacionId, alerta.id, accion);
      if (res && typeof res.mensaje === 'string' && res.mensaje) {
        setConfirmacion(res.mensaje);
      } else {
        setConfirmacion('Estado actualizado');
      }
    } catch {
      setConfirmacion('No se pudo actualizar. Intenta de nuevo.');
    } finally {
      setEnviandoAccion(null);
    }
  };

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        s.card,
        oscuro ? s.cardOscura : s.cardClara,
        { transform: [{ translateX }], opacity },
      ]}
      testID={`alerta-proactiva-${alerta.id}`}
    >
      <View style={s.cardTop}>
        <View style={[s.pill, { backgroundColor: bgCat }]}>
          <Icono size={13} color={colorCat} />
          <Text style={[s.pillTexto, { color: colorCat }]} numberOfLines={1}>
            {meta.etiqueta}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            haptics.medio();
            onDescartar(alerta.id);
          }}
          style={s.descartarBtn}
          accessibilityRole="button"
          accessibilityLabel={`Descartar alerta: ${alerta.titulo}`}
          testID={`descartar-alerta-${alerta.id}`}
        >
          <X size={16} color={oscuro ? AGENTE.tenue : '#64748B'} />
        </Pressable>
      </View>

      <Text style={[s.titulo, oscuro ? s.textoOscuro : s.textoClaro]}>{alerta.titulo}</Text>
      <Text style={[s.resumen, oscuro ? s.tenueOscuro : s.tenueClaro]}>{alerta.resumen}</Text>
      <Text style={[s.fundamento, oscuro ? s.fundamentoOscuro : s.fundamentoClaro]}>
        {alerta.fundamento}
      </Text>

      {cotizacionId !== null ? (
        <View style={s.chipsRow}>
          {patenteEv ? (
            <View style={[s.chipModelo, oscuro ? s.chipModeloOscuro : s.chipModeloClaro]}>
              <Text style={[s.chipModeloTexto, oscuro ? s.textoOscuro : s.textoClaro]}>
                {patenteEv}
              </Text>
            </View>
          ) : null}
          {montoEv ? (
            <View style={[s.chipModelo, oscuro ? s.chipModeloOscuro : s.chipModeloClaro]}>
              <Text style={[s.chipModeloTexto, oscuro ? s.textoOscuro : s.textoClaro]}>
                {montoEv}
              </Text>
            </View>
          ) : null}
          {diasEv !== null ? (
            <View style={[s.chipModelo, oscuro ? s.chipModeloOscuro : s.chipModeloClaro]}>
              <Text style={[s.chipModeloTexto, oscuro ? s.textoOscuro : s.textoClaro]}>
                {diasEv}d sin movimiento
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {modelos.length > 0 ? (
        <View style={s.chipsRow}>
          {modelos.map((mod) => (
            <View
              key={mod}
              style={[s.chipModelo, oscuro ? s.chipModeloOscuro : s.chipModeloClaro]}
            >
              <Text style={[s.chipModeloTexto, oscuro ? s.textoOscuro : s.textoClaro]}>
                {mod}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {confirmacion ? (
        <Text
          style={[s.confirmacionTexto, oscuro ? s.confirmacionOscura : s.confirmacionClara]}
          testID={`confirmacion-conciliar-${alerta.id}`}
        >
          {confirmacion}
        </Text>
      ) : null}

      {cotizacionId !== null ? (
        <View style={s.concilGrid} testID={`acciones-conciliacion-${alerta.id}`}>
          <Pressable
            onPress={() => void ejecutarConciliacion('realizado_fuera_app')}
            disabled={enviandoAccion !== null}
            style={({ pressed }) => [
              s.concilBtn,
              oscuro ? s.concilBtnHechoOscuro : s.concilBtnHechoClaro,
              pressed && s.pressed,
              enviandoAccion !== null && s.disabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Marcar cotización ${cotizacionId} como realizada`}
            testID={`conciliar-hecho-${cotizacionId}`}
          >
            {enviandoAccion === 'realizado_fuera_app' ? (
              <ActivityIndicator size="small" color={oscuro ? '#34D399' : '#047857'} />
            ) : (
              <Check size={15} color={oscuro ? '#34D399' : '#047857'} />
            )}
            <Text style={[s.concilBtnTexto, { color: oscuro ? '#6EE7B7' : '#065F46' }]}>
              Se hizo
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void ejecutarConciliacion('agendado_whatsapp')}
            disabled={enviandoAccion !== null}
            style={({ pressed }) => [
              s.concilBtn,
              oscuro ? s.concilBtnAgendadoOscuro : s.concilBtnAgendadoClaro,
              pressed && s.pressed,
              enviandoAccion !== null && s.disabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Agendar cotización ${cotizacionId} por WhatsApp`}
            testID={`conciliar-agendado-${cotizacionId}`}
          >
            <Calendar size={15} color={oscuro ? '#38BDF8' : '#0369A1'} />
            <Text style={[s.concilBtnTexto, { color: oscuro ? '#7DD3FC' : '#075985' }]}>
              Agendado
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void ejecutarConciliacion('cancelado_cliente')}
            disabled={enviandoAccion !== null}
            style={({ pressed }) => [
              s.concilBtn,
              oscuro ? s.concilBtnCanceladoOscuro : s.concilBtnCanceladoClaro,
              pressed && s.pressed,
              enviandoAccion !== null && s.disabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Marcar cotización ${cotizacionId} como no concretada`}
            testID={`conciliar-cancelado-${cotizacionId}`}
          >
            {enviandoAccion === 'cancelado_cliente' ? (
              <ActivityIndicator size="small" color={oscuro ? '#FB7185' : '#BE123C'} />
            ) : (
              <XCircle size={15} color={oscuro ? '#FB7185' : '#BE123C'} />
            )}
            <Text style={[s.concilBtnTexto, { color: oscuro ? '#FDA4AF' : '#9F1239' }]}>
              No concretó
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void ejecutarConciliacion('posponer')}
            disabled={enviandoAccion !== null}
            style={({ pressed }) => [
              s.concilBtn,
              oscuro ? s.concilBtnLuegoOscuro : s.concilBtnLuegoClaro,
              pressed && s.pressed,
              enviandoAccion !== null && s.disabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Posponer alerta de cotización ${cotizacionId}`}
            testID={`conciliar-posponer-${cotizacionId}`}
          >
            {enviandoAccion === 'posponer' ? (
              <ActivityIndicator size="small" color={oscuro ? '#D4D4D8' : '#475569'} />
            ) : (
              <Clock size={15} color={oscuro ? '#D4D4D8' : '#475569'} />
            )}
            <Text style={[s.concilBtnTexto, oscuro ? s.textoOscuro : s.textoClaro]}>
              Luego
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={s.cardPie}>
          <Pressable
            onPress={() => {
              haptics.ligero();
              onAccion(alerta.accion_sugerida.prompt);
            }}
            style={({ pressed }) => [
              s.accionBtn,
              oscuro ? s.accionBtnOscuro : s.accionBtnClaro,
              pressed && s.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={alerta.accion_sugerida.etiqueta}
            testID={`accion-alerta-${alerta.id}`}
          >
            <Text style={s.accionTexto}>{alerta.accion_sugerida.etiqueta}</Text>
            <ArrowRight size={15} color="#FFFFFF" />
          </Pressable>
          <Text style={[s.hintSwipe, oscuro ? s.tenueOscuro : s.tenueClaro]}>
            Desliza para descartar
          </Text>
        </View>
      )}
    </Animated.View>
  );
}

type BarProps = {
  alertas: AlertaProactivaItem[];
  oscuro?: boolean;
  compactoInicial?: boolean;
  onAccion: (prompt: string) => void;
  onDescartar: (id: string) => void;
  onConciliar?: (
    cotizacionId: number,
    alertaId: string,
    accion: AccionConciliacion,
  ) => Promise<ConciliarCotizacionResponse | void>;
};

export function AlertasProactivasBar({
  alertas,
  oscuro = false,
  compactoInicial = false,
  onAccion,
  onDescartar,
  onConciliar,
}: BarProps) {
  const [expandido, setExpandido] = useState(!compactoInicial);

  if (!alertas || alertas.length === 0) return null;

  const visibles = expandido ? alertas : alertas.slice(0, 1);

  return (
    <View style={s.contenedor} testID="alertas-proactivas-bar">
      <Pressable
        onPress={() => {
          haptics.seleccion();
          setExpandido((v) => !v);
        }}
        style={s.cabecera}
        accessibilityRole="button"
        accessibilityLabel={
          expandido ? 'Contraer alertas del taller' : 'Ver todas las alertas del taller'
        }
      >
        <View style={s.cabeceraIzq}>
          <Sparkles size={15} color={AGENTE.marca} />
          <Text style={[s.cabeceraTitulo, oscuro ? s.textoOscuro : s.textoClaro]}>
            Sugerencias del taller
          </Text>
          <View style={s.contador}>
            <Text style={s.contadorTexto}>{alertas.length}</Text>
          </View>
        </View>
        {alertas.length > 1 ? (
          expandido ? (
            <ChevronUp size={17} color={oscuro ? AGENTE.tenue : '#64748B'} />
          ) : (
            <ChevronDown size={17} color={oscuro ? AGENTE.tenue : '#64748B'} />
          )
        ) : null}
      </Pressable>

      <View style={s.lista}>
        {visibles.map((alerta) => (
          <AlertaCard
            key={alerta.id}
            alerta={alerta}
            oscuro={oscuro}
            onAccion={onAccion}
            onDescartar={onDescartar}
            onConciliar={onConciliar}
          />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: {
    gap: 8,
    marginBottom: 8,
  },
  cabecera: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  cabeceraIzq: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cabeceraTitulo: {
    fontFamily: FF.sansSemiBold,
    fontSize: 13,
  },
  contador: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: AGENTE.marca,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contadorTexto: {
    fontFamily: FF.sansBold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  lista: {
    gap: 10,
  },
  card: {
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  cardOscura: {
    backgroundColor: AGENTE.elevado,
    borderColor: AGENTE.borde,
  },
  cardClara: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '80%',
  },
  pillTexto: {
    fontFamily: FF.sansSemiBold,
    fontSize: 12,
  },
  descartarBtn: {
    width: 44,
    height: 44,
    marginRight: -10,
    marginTop: -8,
    marginBottom: -8,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    fontFamily: FF.sansSemiBold,
    fontSize: 15,
    lineHeight: 20,
  },
  resumen: {
    fontFamily: FF.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  fundamento: {
    fontFamily: FF.sansMedium,
    fontSize: 12,
    lineHeight: 16,
  },
  fundamentoOscuro: {
    color: '#D4D4D8',
  },
  fundamentoClaro: {
    color: '#475569',
  },
  textoOscuro: {
    color: AGENTE.tinta,
  },
  textoClaro: {
    color: '#0F172A',
  },
  tenueOscuro: {
    color: AGENTE.tenue,
  },
  tenueClaro: {
    color: '#475569',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  chipModelo: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipModeloOscuro: {
    backgroundColor: AGENTE.elevadoAlto,
    borderColor: AGENTE.borde,
  },
  chipModeloClaro: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  chipModeloTexto: {
    fontFamily: FF.sansMedium,
    fontSize: 12,
  },
  confirmacionTexto: {
    fontFamily: FF.sansMedium,
    fontSize: 12,
    marginTop: 2,
  },
  confirmacionOscura: {
    color: '#6EE7B7',
  },
  confirmacionClara: {
    color: '#047857',
  },
  concilGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  concilBtn: {
    minHeight: 44,
    flexGrow: 1,
    flexBasis: '46%',
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  concilBtnTexto: {
    fontFamily: FF.sansSemiBold,
    fontSize: 13,
  },
  concilBtnHechoOscuro: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(52, 211, 153, 0.35)',
  },
  concilBtnHechoClaro: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  concilBtnAgendadoOscuro: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  concilBtnAgendadoClaro: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  concilBtnCanceladoOscuro: {
    backgroundColor: 'rgba(251, 113, 133, 0.13)',
    borderColor: 'rgba(251, 113, 133, 0.32)',
  },
  concilBtnCanceladoClaro: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  concilBtnLuegoOscuro: {
    backgroundColor: AGENTE.elevadoAlto,
    borderColor: AGENTE.borde,
  },
  concilBtnLuegoClaro: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  cardPie: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  accionBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accionBtnOscuro: {
    backgroundColor: AGENTE.marca,
  },
  accionBtnClaro: {
    backgroundColor: AGENTE.marca,
  },
  accionTexto: {
    fontFamily: FF.sansSemiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  hintSwipe: {
    fontFamily: FF.sansRegular,
    fontSize: 11,
  },
  pressed: {
    opacity: 0.82,
  },
  disabled: {
    opacity: 0.55,
  },
});
