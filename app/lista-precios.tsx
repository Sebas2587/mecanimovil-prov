import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, Plus, Search } from 'lucide-react-native';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { EsqueletoFilasV7 } from '@/components/v7/piezasV7';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { esErrorDeRed } from '@/utils/errorDeRed';
import { formatoCLP, listaPreciosV7, type ServicioLista } from '@/services/registroPreciosV7Service';

export default function ListaPreciosV7() {
  const [items, setItems] = useState<ServicioLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [categoria, setCategoria] = useState('Todo');

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setItems(await listaPreciosV7.listar());
    } catch (e) {
      setError(esErrorDeRed(e) ? 'Sin conexión' : 'No pudimos cargar tu lista de precios.');
    }
  }, []);
  useFocusEffect(useCallback(() => { void cargar(); }, [cargar]));

  const categorias = useMemo(() => ['Todo', ...Array.from(new Set((items ?? []).map((i) => i.categoria).filter(Boolean)))], [items]);
  const visibles = (items ?? []).filter((i) => (categoria === 'Todo' || i.categoria === categoria) && (!q.trim() || (i.servicio + ' ' + i.repuestos.map((r) => r.nombre).join(' ')).toLowerCase().includes(q.trim().toLowerCase())));
  const grupos = Array.from(new Set(visibles.map((i) => i.categoria || 'Otros')));

  return (
    <SafeAreaView style={s.pantalla}>
      <View style={s.cabecera}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/ajustes' as never))} style={s.icono} accessibilityRole="button" accessibilityLabel="Volver">
          <ChevronLeft size={22} color={MINIMAL.tinta} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
        <TextoMinimal peso="semi" size={34}>Lista de precios</TextoMinimal>
        <TextoMinimal size={15} color={MINIMAL.secundario}>El cotizador usa primero estos precios.</TextoMinimal>
        <View style={s.buscador}>
          <Search size={18} color={MINIMAL.secundario} />
          <TextInput value={q} onChangeText={setQ} placeholder="Buscar servicio o repuesto" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Buscar servicio o repuesto" testID="lista-precios-buscar" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {categorias.map((c) => (
            <Pressable key={c} onPress={() => setCategoria(c)} style={[s.chip, categoria === c && s.chipActivo]} accessibilityRole="button" accessibilityState={{ selected: categoria === c }}>
              <TextoMinimal size={14} color={categoria === c ? MINIMAL.sobreBlanco : MINIMAL.tinta}>{c}</TextoMinimal>
            </Pressable>
          ))}
        </ScrollView>
        {items === null && !error ? <EsqueletoFilasV7 /> : null}
        {error ? (
          <View style={s.estado}>
            <TextoMinimal peso="semi" size={18}>{error}</TextoMinimal>
            <BotonEnCurso titulo="Reintentar" onPress={() => void cargar()} variante="secundario" />
          </View>
        ) : null}
        {items && visibles.length === 0 ? (
          <View style={s.estado}>
            <TextoMinimal peso="semi" size={18}>{items.length === 0 ? 'Todavía no tienes servicios' : 'Sin resultados'}</TextoMinimal>
            <TextoMinimal size={14} color={MINIMAL.secundario}>Agrega un servicio con su mano de obra y repuestos.</TextoMinimal>
          </View>
        ) : null}
        {grupos.map((g) => (
          <View key={g} style={s.grupo}>
            <View style={s.grupoTitulo}>
              <TextoMinimal peso="semi" size={15}>{g}</TextoMinimal>
              <TextoMinimal size={13} color={MINIMAL.secundario}>Precios con IVA</TextoMinimal>
            </View>
            <View style={s.tarjeta}>
              {visibles.filter((i) => (i.categoria || 'Otros') === g).map((i, idx, arr) => (
                <Pressable key={i.id} onPress={() => router.push(('/servicio-precio?id=' + i.id) as never)} style={[s.fila, idx < arr.length - 1 && s.borde, !i.activo && s.inactivo]} accessibilityRole="button" testID={'lista-precios-item-' + i.id}>
                  <View style={s.flex}>
                    <TextoMinimal size={16}>{i.servicio + (i.activo ? '' : ' · Inactivo')}</TextoMinimal>
                    {i.duracion_minutos ? <TextoMinimal size={13} color={MINIMAL.secundario}>{i.duracion_minutos >= 60 ? String(i.duracion_minutos / 60).replace('.', ',') + ' h' : i.duracion_minutos + ' min'}</TextoMinimal> : null}
                    <TextoMinimal size={13} color={MINIMAL.secundario}>
                      {i.repuestos_con_iva > 0 ? 'Mano de obra ' + formatoCLP(i.mano_obra_con_iva) + ' · Repuestos ' + formatoCLP(i.repuestos_con_iva) : 'Sin repuestos'}
                    </TextoMinimal>
                  </View>
                  <TextoMinimal peso="semi" size={17}>{formatoCLP(i.total_con_iva)}</TextoMinimal>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={s.pie}>
        <BotonEnCurso titulo="+  Agregar servicio" onPress={() => router.push('/servicio-precio' as never)} testID="lista-precios-agregar" />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  cabecera: { paddingHorizontal: 16, paddingTop: 8 },
  icono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C1F' },
  contenido: { padding: 20, gap: 14, paddingBottom: 24 },
  buscador: { minHeight: 52, borderRadius: 26, backgroundColor: '#1A1A1D', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, color: MINIMAL.tinta, fontSize: 16, minHeight: 50, outlineStyle: 'none' as never },
  chips: { gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#1A1A1D', justifyContent: 'center' },
  chipActivo: { backgroundColor: MINIMAL.blanco },
  grupo: { gap: 8 },
  grupoTitulo: { flexDirection: 'row', justifyContent: 'space-between' },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, paddingHorizontal: 16 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10 },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2E33' },
  inactivo: { opacity: 0.55 },
  estado: { gap: 10, paddingVertical: 20 },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
});
