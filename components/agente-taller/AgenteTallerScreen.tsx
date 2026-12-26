import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Settings2, Sparkles, SquarePen } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { ComposerAsistente } from '@/components/asistente-taller/ComposerAsistente';
import { AgenteSheet } from '@/components/agente-taller/AgenteSheet';
import { TurnoVista, type Turno } from '@/components/agente-taller/TurnoVista';
import { AGENTE } from '@/design-system/tokens/agente';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import { crearPuertos } from '@/services/agenteTallerService';
import { cuantas } from '@/utils/agenteTaller/servicios';
import { ESTADO_INICIAL, responder } from '@/utils/agenteTaller/flujo';
import { intencion } from '@/utils/agenteTaller/texto';
import type { EstadoAgente, Puertos } from '@/utils/agenteTaller/tipos';
import { navigateBack } from '@/utils/navigateBack';
import { haptics } from '@/utils/haptics';

const FF = TYPOGRAPHY.fontFamily;

function haciendo(texto: string, estado: EstadoAgente): string {
  if (estado.flujo?.paso === 'buscar' || estado.flujo?.paso === 'vehiculo_ref') {
    return 'Buscando precios en tiendas. Puede tardar un minuto…';
  }
  if (estado.flujo) return 'Revisando lo que me dijiste…';
  return intencion(texto) === 'libre' ? 'Pensando…' : 'Consultando tus servicios…';
}

export function AgenteTallerScreen() {
  const insets = useSafeAreaInsets();
  const { puede, rolTaller, obtenerNombreProveedor } = useAuth();
  const queryClient = useQueryClient();
  const puedeEditarServicios = puede('servicios');
  const puertos = useRef<Puertos | null>(null);
  puertos.current ??= crearPuertos();
  const estado = useRef<EstadoAgente>(ESTADO_INICIAL);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const conversacion = useRef(0);
  const scroll = useRef<ScrollView>(null);

  const servicios = useQuery({
    queryKey: ['agente-taller-servicios'],
    queryFn: () => puertos.current!.misServicios(),
    staleTime: 60_000,
  });
  const activos = useMemo(() => (servicios.data ?? []).filter((o) => o.disponible).length, [servicios.data]);

  const cerrar = useCallback(() => navigateBack('/(tabs)'), []);

  const enviar = useCallback(async (texto: string) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    haptics.seleccion();
    const propia = conversacion.current;
    const id = `t-${Date.now()}`;
    setTurnos((prev) => [...prev, { id, pedido: texto, haciendo: haciendo(texto, estado.current) }]);
    try {
      const salida = await responder(estado.current, texto, puertos.current!, { puedeEditarServicios });
      if (propia !== conversacion.current) return;
      estado.current = salida.estado;
      setTurnos((prev) => prev.map((t) => (t.id === id ? { ...t, respuesta: salida.respuesta } : t)));
      void queryClient.invalidateQueries({ queryKey: ['agente-taller-servicios'] });
    } finally {
      if (propia === conversacion.current) {
        enCurso.current = false;
        setOcupado(false);
      }
    }
  }, [puedeEditarServicios, queryClient]);

  const nueva = useCallback(() => {
    conversacion.current += 1;
    enCurso.current = false;
    estado.current = ESTADO_INICIAL;
    setOcupado(false);
    setTurnos([]);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: true }));
    return () => cancelAnimationFrame(frame);
  }, [turnos]);

  const sugerencias = puedeEditarServicios
    ? ['¿Qué servicios tengo configurados?', 'Crear un servicio', 'Modificar un precio']
    : ['¿Qué servicios tengo configurados?'];

  return (
    <KeyboardAvoidingView style={s.pantalla} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <View style={[s.barra, { paddingTop: insets.top + 8 }]}>
        <Pressable style={s.boton} onPress={cerrar} accessibilityRole="button" accessibilityLabel="Volver">
          <ChevronLeft size={22} color={AGENTE.tinta} />
        </Pressable>
        <Text style={s.titulo} numberOfLines={1} accessibilityRole="header">Agente del taller</Text>
        {turnos.length ? (
          <Pressable style={s.boton} onPress={nueva} accessibilityRole="button" accessibilityLabel="Nueva conversación">
            <SquarePen size={20} color={AGENTE.tinta} />
          </Pressable>
        ) : null}
        {rolTaller === 'mandante' ? (
          <Pressable
            style={s.boton}
            onPress={() => router.push('/configuracion-agente-ia')}
            accessibilityRole="button"
            accessibilityLabel="Configurar agente"
          >
            <Settings2 size={20} color={AGENTE.tinta} />
          </Pressable>
        ) : null}
      </View>

      <View style={s.cuerpo}>
        <View style={s.portada} pointerEvents="none">
          <View style={s.halo}><Sparkles size={28} color={AGENTE.marca} /></View>
          <Text style={s.lema}>{obtenerNombreProveedor()}</Text>
          <Text style={s.dato}>
            {servicios.isLoading
              ? 'Leyendo tus servicios…'
              : servicios.isError
                ? 'No pude leer tus servicios'
                : `${cuantas(servicios.data?.length ?? 0)} · ${activos} ${activos === 1 ? 'activa' : 'activas'}`}
          </Text>
        </View>
        <AgenteSheet onCerrar={cerrar} punto={turnos.length ? 2 : 1}>
          <ScrollView
            ref={scroll}
            style={s.lista}
            contentContainerStyle={s.listaContenido}
            keyboardShouldPersistTaps="handled"
          >
            {turnos.length === 0 ? (
              <View style={s.vacio}>
                <Text style={s.pregunta}>¿En qué te ayudo?</Text>
                {sugerencias.map((texto) => (
                  <Pressable
                    key={texto}
                    style={s.sugerencia}
                    onPress={() => void enviar(texto === 'Modificar un precio' ? 'Modificar precio de un servicio' : texto)}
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
              onSinVoz={() => setTurnos((prev) => [...prev, {
                id: `v-${Date.now()}`,
                pedido: 'Voz',
                respuesta: { texto: 'No pude escucharte en este dispositivo. Escribe el pedido.' },
              }])}
            />
          </View>
        </AgenteSheet>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: AGENTE.fondo },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 8, paddingBottom: 4 },
  boton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, minWidth: 0, fontFamily: FF.sansSemiBold, fontSize: 17, color: AGENTE.tinta },
  cuerpo: { flex: 1, minHeight: 0 },
  portada: { position: 'absolute', top: 12, left: 16, right: 16, alignItems: 'center', gap: 6 },
  halo: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: AGENTE.marcaSuave,
    alignItems: 'center', justifyContent: 'center',
  },
  lema: { fontFamily: FF.sansSemiBold, fontSize: 18, color: AGENTE.tinta, textAlign: 'center' },
  dato: { fontFamily: FF.sansRegular, fontSize: 13, color: AGENTE.tenue, textAlign: 'center' },
  lista: { flex: 1, minHeight: 0 },
  listaContenido: { paddingHorizontal: 16, paddingBottom: 12, gap: 18 },
  vacio: { gap: 8 },
  pregunta: { fontFamily: FF.sansSemiBold, fontSize: 20, color: AGENTE.tinta, marginBottom: 4 },
  sugerencia: {
    minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 14,
    backgroundColor: AGENTE.elevado, borderWidth: 1, borderColor: AGENTE.borde,
  },
  sugerenciaTexto: { fontFamily: FF.sansMedium, fontSize: 15, color: AGENTE.tinta },
  pie: { paddingHorizontal: 12, paddingTop: 8 },
});
