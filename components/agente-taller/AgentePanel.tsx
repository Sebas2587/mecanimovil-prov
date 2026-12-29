import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { History, ListChecks, Settings2, Sparkles, SquarePen, X } from 'lucide-react-native';
import agenteIaService from '@/services/agenteIaService';
import type { TareaAgenteResumen } from '@/utils/agenteTaller/tipos';
import { useAuth } from '@/context/AuthContext';
import { useAgenteTaller, useConversacionCompartida } from '@/context/AgenteTallerContext';
import { ComposerAsistente } from '@/components/asistente-taller/ComposerAsistente';
import { AgenteSheet } from '@/components/agente-taller/AgenteSheet';
import { TurnoVista } from '@/components/agente-taller/TurnoVista';
import { HistorialAgenteModal } from '@/components/agente-taller/HistorialAgenteModal';
import { AlertasProactivasBar } from '@/components/agente-taller/AlertasProactivasBar';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';

const FF = TYPOGRAPHY.fontFamily;

const SUGERENCIAS = [
  '¿Qué servicios tengo configurados?',
  '¿Quién está esperando cotización?',
  '¿Qué hay en la agenda de hoy?',
  'Quiero crear un servicio',
];

type Props = {
  onCerrar: () => void;
  /** En el enlace directo no hay pantalla detrás que dejar ver. */
  fondoSolido?: boolean;
};

export function AgentePanel({ onCerrar, fondoSolido = false }: Props) {
  const insets = useSafeAreaInsets();
  const { rolTaller } = useAuth();
  // En teléfonos angostos el título necesita el espacio del ícono.
  const angosto = useWindowDimensions().width < 360;
  const { turnos, hiloId, ocupado, enviar, abrirHilo, avisar, reiniciar } = useConversacionCompartida();
  const { alertasProactivas, descartarAlerta, conciliarCotizacion } = useAgenteTaller();
  const [verHistorial, setVerHistorial] = useState(false);
  const [tabHistorial, setTabHistorial] = useState<'tareas' | 'hilos' | 'acciones' | 'aprendizajes'>('tareas');
  const [tareasActivas, setTareasActivas] = useState<TareaAgenteResumen[]>([]);

  useEffect(() => {
    let cancelado = false;
    if (typeof agenteIaService.listarTareasDueno !== 'function') return undefined;
    void agenteIaService
      .listarTareasDueno({ estado: 'en_curso,esperando_respuesta', limit: 3 })
      .then((res) => {
        if (!cancelado && Array.isArray(res?.tareas)) {
          setTareasActivas(res.tareas);
        }
      })
      .catch(() => {
        /* Silencioso si el rol no tiene acceso o no hay conexión. */
      });
    return () => {
      cancelado = true;
    };
  }, [turnos.length]);
  const scroll = useRef<ScrollView>(null);
  const [cerrando, setCerrando] = useState(false);
  const cerrar = useCallback(() => setCerrando(true), []);

  useEffect(() => {
    if (turnos.length === 0) return undefined;
    const frame = requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [turnos]);

  return (
    <KeyboardAvoidingView
      style={[s.pantalla, fondoSolido && s.solido]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {fondoSolido ? null : (
        <Pressable style={s.velo} onPress={cerrar} accessibilityLabel="Cerrar al tocar fuera" />
      )}
      <View style={[s.cuerpo, { paddingTop: insets.top }]} pointerEvents="box-none">
        <AgenteSheet onCerrar={onCerrar} cerrando={cerrando} punto={turnos.length || alertasProactivas.length ? 2 : 1}>
          <View style={s.barra}>
            {angosto ? null : <View style={s.halo}><Sparkles size={18} color={AGENTE.marca} /></View>}
            <Text style={s.titulo} numberOfLines={1} accessibilityRole="header">Agente del taller</Text>
            <Pressable
              style={s.boton}
              onPress={() => {
                setTabHistorial('hilos');
                setVerHistorial(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Historial y registros del agente"
            >
              <History size={19} color={AGENTE.tinta} />
            </Pressable>
            {turnos.length ? (
              <Pressable style={s.boton} onPress={reiniciar} accessibilityRole="button" accessibilityLabel="Nueva conversación">
                <SquarePen size={19} color={AGENTE.tinta} />
              </Pressable>
            ) : null}
            {rolTaller === 'mandante' ? (
              <Pressable
                style={s.boton}
                onPress={() => router.push('/configuracion-agente-ia')}
                accessibilityRole="button"
                accessibilityLabel="Configurar agente"
              >
                <Settings2 size={19} color={AGENTE.tinta} />
              </Pressable>
            ) : null}
            <Pressable style={s.boton} onPress={cerrar} accessibilityRole="button" accessibilityLabel="Cerrar agente">
              <X size={21} color={AGENTE.tinta} />
            </Pressable>
          </View>
          {tareasActivas.length > 0 ? (
            <Pressable
              style={s.bannerTareas}
              onPress={() => {
                const primera = tareasActivas[0];
                if (primera?.hilo_id && primera.hilo_id !== hiloId) {
                  void abrirHilo(primera.hilo_id);
                } else {
                  setTabHistorial('tareas');
                  setVerHistorial(true);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel="Ver tareas activas del agente"
              testID="agente-banner-tareas-activas"
            >
              <ListChecks size={15} color={AGENTE.marca} />
              <Text style={s.bannerTareasTexto} numberOfLines={1}>
                {tareasActivas.length === 1
                  ? `${tareasActivas[0].estado_etiqueta}: ${tareasActivas[0].titulo}`
                  : `${tareasActivas.length} tareas activas o esperando respuesta`}
              </Text>
              <Text style={s.bannerTareasAccion}>Ver</Text>
            </Pressable>
          ) : null}
          <ScrollView
            ref={scroll}
            style={s.lista}
            contentContainerStyle={s.listaContenido}
            keyboardShouldPersistTaps="handled"
          >
            <AlertasProactivasBar
              alertas={alertasProactivas}
              oscuro
              compactoInicial={turnos.length > 0}
              onAccion={(prompt) => void enviar(prompt)}
              onDescartar={(id) => void descartarAlerta(id)}
              onConciliar={(cotId, alertaId, accion) =>
                conciliarCotizacion(cotId, alertaId, { accion })
              }
            />
            {turnos.length === 0 ? (
              <View style={s.vacio}>
                <Text style={s.pregunta}>¿En qué te ayudo?</Text>
                {SUGERENCIAS.map((texto) => (
                  <Pressable
                    key={texto}
                    style={s.sugerencia}
                    onPress={() => void enviar(texto)}
                    accessibilityRole="button"
                    accessibilityLabel={texto}
                  >
                    <Text style={s.sugerenciaTexto}>{texto}</Text>
                  </Pressable>
                ))}
              </View>
            ) : turnos.map((turno, i) => (
              <TurnoVista key={turno.id} turno={turno} activo={i === turnos.length - 1 && !ocupado} onElegir={enviar} />
            ))}
          </ScrollView>
          <View style={[s.pie, { paddingBottom: insets.bottom + 12 }]}>
            <ComposerAsistente
              oscuro
              placeholder="Pregunta o pide algo del taller"
              disabled={ocupado}
              onSubmit={(texto) => void enviar(texto)}
              onSinVoz={() => avisar('Voz', 'No pude escucharte en este dispositivo. Escribe el pedido.')}
            />
          </View>
        </AgenteSheet>
      </View>
      <HistorialAgenteModal
        visible={verHistorial}
        oscuro
        hiloActualId={hiloId}
        tabInicial={tabHistorial}
        onCerrar={() => setVerHistorial(false)}
        onAbrirHilo={(id) => void abrirHilo(id)}
        onNuevaConversacion={reiniciar}
      />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1 },
  solido: { backgroundColor: AGENTE.fondo },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(5, 5, 8, 0.55)' },
  cuerpo: { flex: 1, minHeight: 0 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingLeft: 16, paddingRight: 8, paddingBottom: 4 },
  halo: {
    width: 32, height: 32, borderRadius: 16, marginRight: 8, backgroundColor: AGENTE.marcaSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  boton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, minWidth: 0, fontFamily: FF.sansSemiBold, fontSize: 16, color: AGENTE.tinta },
  lista: { flex: 1, minHeight: 0 },
  listaContenido: { paddingHorizontal: 16, paddingBottom: 12, gap: 18 },
  vacio: { gap: 8 },
  pregunta: { fontFamily: FF.sansSemiBold, fontSize: 20, color: AGENTE.tinta, marginVertical: 4 },
  sugerencia: {
    minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14,
    backgroundColor: AGENTE.elevado, borderWidth: 1, borderColor: AGENTE.borde,
  },
  sugerenciaTexto: { fontFamily: FF.sansMedium, fontSize: 15, color: AGENTE.tinta },
  pie: { paddingHorizontal: 12, paddingTop: 8 },
  bannerTareas: {
    minHeight: 44,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: AGENTE.marcaSuave,
    borderWidth: 1,
    borderColor: 'rgba(253, 43, 123, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerTareasTexto: { flex: 1, minWidth: 0, fontFamily: FF.sansMedium, fontSize: 13, color: AGENTE.tinta },
  bannerTareasAccion: { fontFamily: FF.sansSemiBold, fontSize: 12, color: AGENTE.marca },
});
