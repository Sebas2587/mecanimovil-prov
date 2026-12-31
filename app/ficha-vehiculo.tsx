import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { CabeceraV7 } from '@/components/v7/CabeceraV7';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { ESTADO_TEXTO, fechaCorta, fichaV7, patenteVisible, type Ficha } from '@/services/fichaEdicionV7Service';
import { formatoCLP, mensajeErrorApi } from '@/services/registroPreciosV7Service';

type Pestana = 'resumen' | 'historial';
type Filtro = 'todo' | 'cotizaciones';

export default function FichaVehiculoV7() {
  const { patente } = useLocalSearchParams<{ patente?: string }>();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<Pestana>('resumen');
  const [filtro, setFiltro] = useState<Filtro>('todo');

  const cargar = useCallback(() => {
    setCargando(true);
    setError(null);
    fichaV7.obtener(String(patente || '')).then(setFicha).catch((e) => setError(mensajeErrorApi(e, 'No pudimos cargar la ficha del vehículo.'))).finally(() => setCargando(false));
  }, [patente]);
  useEffect(() => { cargar(); }, [cargar]);

  const dato = (k: string, v: string | number | null | undefined) => (
    <View style={s.dato} key={k}>
      <TextoMinimal size={13} color={MINIMAL.secundario}>{k}</TextoMinimal>
      <TextoMinimal peso="semi" size={16}>{v === null || v === undefined || v === '' ? '—' : String(v)}</TextoMinimal>
    </View>
  );

  const historial = ficha?.historial ?? [];
  const visibles = filtro === 'todo' ? historial : historial.filter((h) => h.tipo === 'cotizacion');

  return (
    <SafeAreaView style={s.pantalla}>
      <CabeceraV7 titulo="Ficha del vehículo" onVolver={() => (router.canGoBack() ? router.back() : router.replace('/' as never))} testID="ficha-volver" />
      <ScrollView contentContainerStyle={s.contenido}>
        {cargando ? <TextoMinimal size={15} color={MINIMAL.secundario}>Cargando…</TextoMinimal> : null}
        {error ? (
          <View style={s.tarjeta}>
            <TextoMinimal size={15}>{error}</TextoMinimal>
            <Pressable onPress={cargar} style={s.reintentar} accessibilityRole="button"><TextoMinimal peso="semi" size={15}>Reintentar</TextoMinimal></Pressable>
          </View>
        ) : null}
        {ficha ? (
          <>
            <View style={s.tituloFila}>
              <TextoMinimal peso="semi" size={32} style={s.flex}>{[ficha.marca, ficha.modelo].filter(Boolean).join(' ') || 'Vehículo'}</TextoMinimal>
              <View style={s.patente}><TextoMinimal peso="semi" size={14}>{patenteVisible(ficha.patente)}</TextoMinimal></View>
            </View>
            <View style={s.segmento}>
              {(['resumen', 'historial'] as Pestana[]).map((p) => (
                <Pressable key={p} onPress={() => setPestana(p)} style={[s.seg, pestana === p && s.segActivo]} accessibilityRole="tab" accessibilityState={{ selected: pestana === p }} testID={'ficha-' + p}>
                  <TextoMinimal peso="semi" size={15} color={pestana === p ? MINIMAL.fondo : MINIMAL.secundario}>{p === 'resumen' ? 'Resumen' : 'Historial · ' + historial.length}</TextoMinimal>
                </Pressable>
              ))}
            </View>
            {pestana === 'resumen' ? (
              <>
                <View style={[s.tarjeta, s.grilla]}>
                  {dato('Marca', ficha.marca)}
                  {dato('Modelo', ficha.modelo)}
                  {dato('Año', ficha.anio)}
                  {dato('Cilindrada', ficha.cilindrada)}
                  {dato('Motor', ficha.motor)}
                  {dato('Combustible', ficha.combustible)}
                  <View style={s.vin}>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>VIN</TextoMinimal>
                    <TextoMinimal peso="semi" size={16}>{ficha.vin || '—'}</TextoMinimal>
                  </View>
                </View>
                {ficha.cliente ? (
                  <View style={s.tarjeta}>
                    <TextoMinimal peso="semi" size={16}>{ficha.cliente.nombre || 'Cliente'}</TextoMinimal>
                    {ficha.cliente.telefono ? <TextoMinimal size={14} color={MINIMAL.secundario}>{ficha.cliente.telefono}</TextoMinimal> : null}
                  </View>
                ) : null}
                <View style={[s.tarjeta, s.filaEntre]}>
                  <View>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>Kilometraje</TextoMinimal>
                    <TextoMinimal peso="semi" size={20}>{ficha.kilometraje ? ficha.kilometraje.toLocaleString('es-CL') + ' km' : '—'}</TextoMinimal>
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={s.chips}>
                  {(['todo', 'cotizaciones'] as Filtro[]).map((f) => (
                    <Pressable key={f} onPress={() => setFiltro(f)} style={[s.chip, filtro === f && s.chipActivo]} accessibilityRole="button" accessibilityState={{ selected: filtro === f }}>
                      <TextoMinimal size={14} color={filtro === f ? MINIMAL.fondo : MINIMAL.tinta}>{f === 'todo' ? 'Todo' : 'Cotizaciones'}</TextoMinimal>
                    </Pressable>
                  ))}
                </View>
                {visibles.length === 0 ? <TextoMinimal size={15} color={MINIMAL.secundario}>Todavía no hay registros de este vehículo.</TextoMinimal> : null}
                {visibles.map((h) => (
                  <Pressable key={h.tipo + h.id} onPress={() => router.push((`/detalle-trabajo?id=${h.id}`) as never)} style={s.tarjeta} accessibilityRole="button" testID={'ficha-historial-' + h.id}>
                    <View style={s.filaEntre}>
                      <TextoMinimal size={13} color={MINIMAL.secundario} style={s.flex}>{fechaCorta(h.fecha) + ' · Cotización N.º\u00a0' + h.numero}</TextoMinimal>
                      <TextoMinimal size={13} numberOfLines={1} color={h.estado === 'aceptada' ? '#6FCF97' : MINIMAL.secundario}>{'● ' + (ESTADO_TEXTO[h.estado] || h.estado)}</TextoMinimal>
                    </View>
                    <View style={s.filaEntre}>
                      <TextoMinimal peso="semi" size={16} style={s.flex}>{h.titulo}</TextoMinimal>
                      <TextoMinimal peso="semi" size={17}>{formatoCLP(h.total_con_iva)}</TextoMinimal>
                      <ChevronRight size={18} color={MINIMAL.secundario} />
                    </View>
                  </Pressable>
                ))}
                <View style={s.tarjeta}>
                  <TextoMinimal peso="semi" size={15}>Reutilizar es opcional</TextoMinimal>
                  <TextoMinimal size={14} color={MINIMAL.secundario}>Abre un registro para reutilizarlo si lo deseas. Los precios pueden haber cambiado. Montos con IVA incluido.</TextoMinimal>
                </View>
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  contenido: { padding: 20, gap: 14, paddingBottom: 32 },
  tituloFila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  patente: { borderWidth: 1, borderColor: '#3A3A40', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  segmento: { flexDirection: 'row', backgroundColor: '#1A1A1D', borderRadius: 24, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segActivo: { backgroundColor: MINIMAL.tinta },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 6 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  dato: { width: '33.33%', gap: 2, paddingRight: 6 },
  vin: { width: '100%', gap: 2 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: '#3A3A40', justifyContent: 'center' },
  chipActivo: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
  reintentar: { minHeight: 44, justifyContent: 'center' },
});
