import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Phone, MessageCircle } from 'lucide-react-native';
import { CotizacionLibreModal } from '@/components/chats/CotizacionLibreModal';
import { HojaArrastrable } from '@/components/v7/HojaArrastrable';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { desplazarAlFoco } from '@/components/v7/desplazarAlFoco';
import { soloDigitos } from '@/services/registroPreciosV7Service';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { CabeceraV7 } from '@/components/v7/CabeceraV7';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { ESTADO_TEXTO, fechaCorta, fichaV7, patenteVisible, type Ficha } from '@/services/fichaEdicionV7Service';
import { formatoCLP, mensajeErrorApi } from '@/services/registroPreciosV7Service';
import { useAvisoBreve } from '@/components/estados/avisos';

type Pestana = 'resumen' | 'historial';
type Filtro = 'todo' | 'cotizaciones';

export default function FichaVehiculoV7() {
  const { patente } = useLocalSearchParams<{ patente?: string }>();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<Pestana>('resumen');
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const { width: ancho } = useWindowDimensions();
  const { mostrar } = useAvisoBreve();
  const [nueva, setNueva] = useState(false);
  const [kmHoja, setKmHoja] = useState(false);
  const [kmTexto, setKmTexto] = useState('');
  const [kmGuardando, setKmGuardando] = useState(false);
  const [kmError, setKmError] = useState<string | null>(null);

  const telefono = (ficha?.cliente?.telefono || '').replace(/[^\d+]/g, '');
  const digitos = telefono.replace(/\D/g, '');
  const abrir = (url: string) => { Linking.openURL(url).catch(() => mostrar({ texto: 'No pudimos abrir esa app.' })); };
  const guardarKm = async () => {
    const km = Number(soloDigitos(kmTexto));
    if (!ficha || !(km > 0)) { setKmError('Escribe el kilometraje.'); return; }
    setKmGuardando(true);
    setKmError(null);
    try {
      const r = await fichaV7.kilometraje(ficha.patente, km);
      setFicha({ ...ficha, kilometraje: r.kilometraje });
      setKmHoja(false);
      mostrar({ texto: 'Guardado' });
    } catch (e) {
      setKmError(mensajeErrorApi(e, 'No pudimos guardar el kilometraje.'));
    } finally {
      setKmGuardando(false);
    }
  };

  const cargar = useCallback(() => {
    setCargando(true);
    setError(null);
    fichaV7.obtener(String(patente || '')).then(setFicha).catch((e) => setError(mensajeErrorApi(e, 'No pudimos cargar la ficha del vehículo.'))).finally(() => setCargando(false));
  }, [patente]);
  useEffect(() => { cargar(); }, [cargar]);

  const dato = (k: string, v: string | number | null | undefined) => (
    <View style={[s.dato, s.flex]} key={k}>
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
                <View style={s.tarjeta} testID="ficha-grilla">
                  {(ancho < 360
                    ? [['Marca', ficha.marca, 'Modelo', ficha.modelo], ['Año', ficha.anio, 'Cilindrada', ficha.cilindrada], ['Motor', ficha.motor, 'Combustible', ficha.combustible]]
                    : [['Marca', ficha.marca, 'Modelo', ficha.modelo, 'Año', ficha.anio], ['Cilindrada', ficha.cilindrada, 'Motor', ficha.motor, 'Combustible', ficha.combustible]]
                  ).map((fila, k) => (
                    <View style={s.grilla} key={k}>
                      {Array.from({ length: fila.length / 2 }, (_, j) => dato(String(fila[j * 2]), fila[j * 2 + 1] as string | number | null))}
                    </View>
                  ))}
                  <View style={s.vin}>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>VIN</TextoMinimal>
                    <TextoMinimal peso="semi" size={16}>{ficha.vin || '—'}</TextoMinimal>
                  </View>
                </View>
                {ficha.cliente ? (
                  <View style={s.tarjeta}>
                    <TextoMinimal peso="semi" size={16}>{ficha.cliente.nombre || 'Cliente'}</TextoMinimal>
                    {ficha.cliente.telefono ? <TextoMinimal size={14} color={MINIMAL.secundario}>{ficha.cliente.telefono}</TextoMinimal> : null}
                    {digitos.length >= 8 ? (
                      <View style={s.acciones}>
                        <Pressable onPress={() => abrir('tel:' + telefono)} style={s.accion} accessibilityRole="button" accessibilityLabel="Llamar al cliente" testID="ficha-llamar">
                          <Phone size={16} color={MINIMAL.tinta} />
                          <TextoMinimal peso="semi" size={14}>Llamar</TextoMinimal>
                        </Pressable>
                        <Pressable onPress={() => abrir('https://wa.me/' + (digitos.length === 9 && digitos.startsWith('9') ? '56' + digitos : digitos))} style={s.accion} accessibilityRole="button" accessibilityLabel="Enviar mensaje por WhatsApp" testID="ficha-mensaje">
                          <MessageCircle size={16} color={MINIMAL.tinta} />
                          <TextoMinimal peso="semi" size={14}>Mensaje</TextoMinimal>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <View style={[s.tarjeta, s.filaEntre]}>
                  <View>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>Kilometraje</TextoMinimal>
                    <TextoMinimal peso="semi" size={20}>{ficha.kilometraje ? ficha.kilometraje.toLocaleString('es-CL') + ' km' : '—'}</TextoMinimal>
                  </View>
                  {ficha.kilometraje_editable ? (
                    <Pressable onPress={() => { setKmTexto(ficha.kilometraje ? String(ficha.kilometraje) : ''); setKmError(null); setKmHoja(true); }} style={s.accion} accessibilityRole="button" testID="ficha-km-actualizar">
                      <TextoMinimal peso="semi" size={14}>Actualizar</TextoMinimal>
                    </Pressable>
                  ) : null}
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
      {ficha && pestana === 'resumen' ? (
        <View style={s.pie}>
          <Pressable onPress={() => setNueva(true)} style={s.botonPrincipal} accessibilityRole="button" testID="ficha-nueva-cotizacion">
            <TextoMinimal peso="semi" size={16} color={MINIMAL.fondo}>Nueva cotización</TextoMinimal>
          </Pressable>
        </View>
      ) : null}
      <CotizacionLibreModal visible={nueva} pasoPatenteMinimal patenteInicial={ficha?.patente || String(patente || '')} onClose={() => setNueva(false)} onEnviada={() => { setNueva(false); cargar(); }} />
      <HojaArrastrable visible={kmHoja} onCerrar={() => setKmHoja(false)} testID="ficha-km-hoja">
        <TextoMinimal peso="semi" size={22}>Actualizar kilometraje</TextoMinimal>
        <TextInput value={kmTexto ? Number(soloDigitos(kmTexto)).toLocaleString('es-CL') : ''} onChangeText={(t) => setKmTexto(soloDigitos(t).slice(0, 7))} onFocus={desplazarAlFoco} keyboardType="number-pad" placeholder="Ej.: 73.020" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Kilometraje" testID="ficha-km-input" />
        {kmError ? <TextoMinimal size={14} color="#E58A8A">{kmError}</TextoMinimal> : null}
        <BotonEnCurso titulo="Guardar" tituloEnCurso="Guardando…" enCurso={kmGuardando} deshabilitado={!soloDigitos(kmTexto) || kmGuardando} onPress={() => { void guardarKm(); }} testID="ficha-km-guardar" />
      </HojaArrastrable>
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
  grilla: { flexDirection: 'row', gap: 6 },
  dato: { gap: 2, paddingRight: 6 },
  acciones: { flexDirection: 'row', gap: 8, marginTop: 6 },
  accion: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: '#3A3A40' },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  botonPrincipal: { minHeight: 52, borderRadius: 26, backgroundColor: MINIMAL.tinta, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 14, color: MINIMAL.tinta, fontSize: 16, outlineStyle: 'none' as never },
  vin: { width: '100%', gap: 2 },
  filaEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: '#3A3A40', justifyContent: 'center' },
  chipActivo: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
  reintentar: { minHeight: 44, justifyContent: 'center' },
});
