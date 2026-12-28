import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Clock, Database, MessageSquare, Plus, ShieldCheck, X } from 'lucide-react-native';
import agenteIaService from '@/services/agenteIaService';
import { AGENTE } from '@/design-system/tokens/agente';
import { COLORS } from '@/app/design-system/tokens';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import type { AccionLogItem, HiloResumenItem } from '@/utils/agenteTaller/tipos';

const FF = TYPOGRAPHY.fontFamily;
const I = COLORS.institutional;

type Props = {
  visible: boolean;
  oscuro?: boolean;
  hiloActualId?: number | null;
  onCerrar: () => void;
  onAbrirHilo: (hiloId: number) => void;
  onNuevaConversacion: () => void;
};

function fechaCorta(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('es-CL', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const HistorialAgenteModal = React.memo(function HistorialAgenteModal({
  visible,
  oscuro = true,
  hiloActualId,
  onCerrar,
  onAbrirHilo,
  onNuevaConversacion,
}: Props) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'hilos' | 'acciones'>('hilos');
  const [cargando, setCargando] = useState(false);
  const [hilos, setHilos] = useState<HiloResumenItem[]>([]);
  const [acciones, setAcciones] = useState<AccionLogItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const [h, a] = await Promise.all([
        agenteIaService.listarHilosDueno(),
        agenteIaService.listarAccionesDueno(),
      ]);
      setHilos(Array.isArray(h) ? h : []);
      setAcciones(Array.isArray(a) ? a : []);
    } catch {
      setError('No pude cargar los registros del agente. Intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      void cargar();
    }
  }, [visible, cargar]);

  const bg = oscuro ? AGENTE.hoja : '#F4F4F6';
  const card = oscuro ? AGENTE.elevado : '#FFFFFF';
  const borde = oscuro ? AGENTE.borde : I.surfaceStrong;
  const tinta = oscuro ? AGENTE.tinta : I.ink;
  const tenue = oscuro ? AGENTE.tenue : I.muted;
  const marca = oscuro ? AGENTE.marca : I.primary;
  const verde = oscuro ? '#34D399' : '#047857';
  const verdeBg = oscuro ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5';

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onCerrar}>
      <View style={s.overlay}>
        <View style={[s.sheet, { backgroundColor: bg, paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.header}>
            <Text style={[s.titulo, { color: tinta }]}>Registros del Agente</Text>
            <Pressable
              onPress={onCerrar}
              style={s.cerrarBtn}
              accessibilityRole="button"
              accessibilityLabel="Cerrar registros"
            >
              <X size={20} color={tinta} />
            </Pressable>
          </View>

          <View style={[s.tabs, { borderColor: borde }]}>
            <Pressable
              onPress={() => setTab('hilos')}
              style={[s.tab, tab === 'hilos' && { borderBottomColor: marca, borderBottomWidth: 2 }]}
              accessibilityRole="tab"
            >
              <MessageSquare size={15} color={tab === 'hilos' ? marca : tenue} />
              <Text style={[s.tabTexto, { color: tab === 'hilos' ? marca : tenue }]}>
                Conversaciones ({hilos.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('acciones')}
              style={[s.tab, tab === 'acciones' && { borderBottomColor: marca, borderBottomWidth: 2 }]}
              accessibilityRole="tab"
            >
              <Database size={15} color={tab === 'acciones' ? marca : tenue} />
              <Text style={[s.tabTexto, { color: tab === 'acciones' ? marca : tenue }]}>
                Acciones en BD ({acciones.length})
              </Text>
            </Pressable>
          </View>

          {tab === 'hilos' ? (
            <View style={s.nuevaWrap}>
              <Pressable
                onPress={() => {
                  onNuevaConversacion();
                  onCerrar();
                }}
                style={[s.nuevaBtn, { backgroundColor: marca }]}
                accessibilityRole="button"
                accessibilityLabel="Iniciar nueva conversación"
              >
                <Plus size={16} color="#FFFFFF" />
                <Text style={s.nuevaTexto}>Nueva conversación</Text>
              </Pressable>
            </View>
          ) : null}

          {cargando ? (
            <View style={s.centro}>
              <ActivityIndicator size="small" color={marca} />
              <Text style={[s.vacioTexto, { color: tenue }]}>Cargando registros…</Text>
            </View>
          ) : error ? (
            <View style={s.centro}>
              <Text style={[s.vacioTexto, { color: tenue }]}>{error}</Text>
            </View>
          ) : (
            <ScrollView style={s.lista} contentContainerStyle={s.listaContent}>
              {tab === 'hilos' ? (
                hilos.length === 0 ? (
                  <View style={s.centro}>
                    <Clock size={22} color={tenue} />
                    <Text style={[s.vacioTexto, { color: tenue }]}>Aún no hay conversaciones guardadas.</Text>
                  </View>
                ) : (
                  hilos.map((h) => {
                    const activo = h.id === hiloActualId;
                    return (
                      <Pressable
                        key={h.id}
                        onPress={() => {
                          onAbrirHilo(h.id);
                          onCerrar();
                        }}
                        style={[
                          s.itemCard,
                          { backgroundColor: card, borderColor: activo ? marca : borde },
                        ]}
                        accessibilityRole="button"
                      >
                        <View style={s.filaTop}>
                          <Text style={[s.itemTitulo, { color: tinta }]} numberOfLines={1}>
                            {h.titulo || `Conversación #${h.id}`}
                          </Text>
                          <Text style={[s.fecha, { color: tenue }]}>{fechaCorta(h.actualizado_en)}</Text>
                        </View>
                        {h.ultimo_extracto ? (
                          <Text style={[s.extracto, { color: tenue }]} numberOfLines={2}>
                            {h.ultimo_extracto}
                          </Text>
                        ) : null}
                        <View style={s.metaRow}>
                          <Text style={[s.metaTag, { color: tenue }]}>
                            {h.cantidad_mensajes ?? 0} mensajes
                          </Text>
                          {(h.cantidad_acciones ?? 0) > 0 ? (
                            <Text style={[s.metaTag, { color: verde }]}>
                              · {h.cantidad_acciones} acciones en BD
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })
                )
              ) : acciones.length === 0 ? (
                <View style={s.centro}>
                  <Database size={22} color={tenue} />
                  <Text style={[s.vacioTexto, { color: tenue }]}>
                    Todavía no hay mutaciones registradas en la base de datos.
                  </Text>
                </View>
              ) : (
                acciones.map((a) => (
                  <View key={a.id} style={[s.itemCard, { backgroundColor: card, borderColor: borde }]}>
                    <View style={s.filaTop}>
                      <View style={[s.verifPill, { backgroundColor: verdeBg }]}>
                        <ShieldCheck size={13} color={verde} />
                        <Text style={[s.verifTexto, { color: verde }]}>
                          {a.verificado_en_bd ? 'Verificado en BD' : 'Ejecutado'}
                        </Text>
                      </View>
                      <Text style={[s.fecha, { color: tenue }]}>{fechaCorta(a.creado_en)}</Text>
                    </View>
                    <Text style={[s.itemTitulo, { color: tinta }]}>{a.titulo}</Text>
                    <Text style={[s.extracto, { color: tenue }]}>{a.resumen}</Text>
                    {a.evidencia_verificacion ? (
                      <Text style={[s.evidencia, { color: tenue }]}>{a.evidencia_verificacion}</Text>
                    ) : null}
                    <Text style={[s.metaTag, { color: tenue }]}>
                      {a.tipo_accion} · {a.entidad}{a.entidad_id ? ` #${a.entidad_id}` : ''}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
});

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: { flex: 1, maxHeight: '92%', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  titulo: { fontFamily: FF.sansSemiBold, fontSize: 18 },
  cerrarBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, paddingHorizontal: 12 },
  tab: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  tabTexto: { fontFamily: FF.sansSemiBold, fontSize: 13 },
  nuevaWrap: { paddingHorizontal: 16, paddingTop: 12 },
  nuevaBtn: {
    minHeight: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  nuevaTexto: { fontFamily: FF.sansSemiBold, fontSize: 14, color: '#FFFFFF' },
  lista: { flex: 1 },
  listaContent: { padding: 16, gap: 10 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 10 },
  vacioTexto: { fontFamily: FF.sansRegular, fontSize: 14, textAlign: 'center' },
  itemCard: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  filaTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemTitulo: { fontFamily: FF.sansSemiBold, fontSize: 14, flex: 1, minWidth: 0 },
  fecha: { fontFamily: FF.sansRegular, fontSize: 11 },
  extracto: { fontFamily: FF.sansRegular, fontSize: 13, lineHeight: 18 },
  evidencia: { fontFamily: FF.sansRegular, fontSize: 11, lineHeight: 16 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  metaTag: { fontFamily: FF.sansMedium, fontSize: 11 },
  verifPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  verifTexto: { fontFamily: FF.sansSemiBold, fontSize: 11 },
});
