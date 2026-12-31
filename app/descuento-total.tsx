import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CabeceraV7 } from '@/components/v7/CabeceraV7';
import { desplazarAlFoco } from '@/components/v7/desplazarAlFoco';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { useAvisoBreve } from '@/components/estados/avisos';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { borradorV7 } from '@/services/borradorEdicionV7';
import { edicionV7, patenteVisible, type Descuento } from '@/services/fichaEdicionV7Service';
import { formatoCLP, mensajeErrorApi, soloDigitos } from '@/services/registroPreciosV7Service';
import { HojaSinGuardar, useBorrador, useSalidaSinGuardar } from './editar-cotizacion';

export default function DescuentoTotalV7() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const b = useBorrador();
  const { mostrar: mostrarAvisoBreve } = useAvisoBreve();
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listo = !!b && b.id === Number(id);
  const { salida, setSalida, permitir } = useSalidaSinGuardar(listo);

  const setDesc = (cambio: Partial<Descuento>) => {
    if (!b) return;
    borradorV7.actualizar({ descuento: { ...b.descuento, ...cambio } });
  };

  const guardar = async () => {
    if (!b || guardando) return false;
    setGuardando(true);
    setError(null);
    try {
      const e = await edicionV7.guardar(b.id, borradorV7.cuerpo());
      borradorV7.limpiar();
      borradorV7.iniciar(e);
      mostrarAvisoBreve({ texto: 'Guardado' });
      return true;
    } catch (err) {
      setError(mensajeErrorApi(err, 'No pudimos guardar los cambios.'));
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const fila = (k: string, v: string, fuerte = false) => (
    <View style={s.fila} key={k}>
      <TextoMinimal size={fuerte ? 16 : 15} peso={fuerte ? 'semi' : 'regular'} style={s.flex}>{k}</TextoMinimal>
      <TextoMinimal size={fuerte ? 24 : 15} peso={fuerte ? 'semi' : 'regular'} color={fuerte ? MINIMAL.tinta : MINIMAL.secundario}>{v}</TextoMinimal>
    </View>
  );
  const opcion = (texto: string, sel: boolean, onPress: () => void, testID: string) => (
    <Pressable onPress={onPress} style={[s.seg, sel && s.segActivo]} accessibilityRole="button" accessibilityState={{ selected: sel }} testID={testID}>
      <TextoMinimal peso="semi" size={14} color={sel ? MINIMAL.fondo : MINIMAL.secundario}>{texto}</TextoMinimal>
    </Pressable>
  );

  const c = b?.calculo;
  const d = b?.descuento;
  const invalido = listo ? borradorV7.invalido() : null;
  const v = b?.original.vehiculo;
  const soloMo = (c?.iva_modo ?? b?.iva_modo) === 'solo_mano_obra';

  return (
    <SafeAreaView style={s.pantalla}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <CabeceraV7 titulo={'Cotización N.º\u00a0' + (b?.original.numero ?? '')} onVolver={() => router.back()} derecha={listo && borradorV7.sucio() ? <View style={s.pastilla}><TextoMinimal size={13} color="#E2B93B">● Sin guardar</TextoMinimal></View> : null} testID="descuento-volver" />
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          <TextoMinimal peso="semi" size={32}>Descuento y total</TextoMinimal>
          {!listo || !b || !d ? (
            <>
              <TextoMinimal size={15} color={MINIMAL.secundario}>Abre la cotización desde «Editar cotización».</TextoMinimal>
              {id ? <Pressable onPress={() => router.replace((`/editar-cotizacion?id=${id}`) as never)} style={s.enlace} accessibilityRole="button"><TextoMinimal peso="semi" size={15}>Ir a editar cotización</TextoMinimal></Pressable> : null}
            </>
          ) : (
            <>
              <TextoMinimal size={15} color={MINIMAL.secundario}>{[v?.marca, v?.modelo, v?.anio].filter(Boolean).join(' ') + (v?.patente ? ' · ' + patenteVisible(v.patente) : '')}</TextoMinimal>
              <View style={s.fila}>
                <TextoMinimal peso="semi" size={15}>Descuento</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario} style={s.flex}>opcional · Aplicar a mano de obra o al total</TextoMinimal>
              </View>
              <View style={s.tarjeta}>
                <View style={s.segmento}>
                  {opcion('Sin descuento', d.tipo === 'ninguno', () => setDesc({ tipo: 'ninguno', valor: '0' }), 'descuento-ninguno')}
                  {opcion('Porcentaje', d.tipo === 'porcentaje', () => setDesc({ tipo: 'porcentaje', valor: d.tipo === 'porcentaje' ? d.valor : '' }), 'descuento-porcentaje')}
                  {opcion('Monto', d.tipo === 'monto', () => setDesc({ tipo: 'monto', valor: d.tipo === 'monto' ? d.valor : '' }), 'descuento-monto')}
                </View>
                {d.tipo !== 'ninguno' ? (
                  <View style={s.fila}>
                    <TextInput
                      value={d.valor ? (d.tipo === 'monto' ? formatoCLP(Number(d.valor)) : d.valor + '%') : ''}
                      onChangeText={(t) => setDesc({ valor: soloDigitos(t).slice(0, d.tipo === 'monto' ? 9 : 3) })}
                      onFocus={desplazarAlFoco}
                      keyboardType="number-pad"
                      placeholder={d.tipo === 'monto' ? '$0' : '0%'}
                      placeholderTextColor="#8E8E95"
                      style={s.input}
                      accessibilityLabel={d.tipo === 'monto' ? 'Monto del descuento' : 'Porcentaje de descuento'}
                      testID="descuento-valor"
                    />
                    <View style={[s.segmento, s.flex, { minWidth: 0 }]}>
                      {opcion('Mano de obra', d.base === 'mano_obra', () => setDesc({ base: 'mano_obra' }), 'descuento-base-mano')}
                      {opcion('Total', d.base === 'total', () => setDesc({ base: 'total' }), 'descuento-base-total')}
                    </View>
                  </View>
                ) : null}
              </View>
              <View style={s.fila}>
                <TextoMinimal peso="semi" size={15}>IVA 19%</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario} style={s.flex}>por cotización</TextoMinimal>
              </View>
              <View style={s.tarjeta}>
                <View style={s.segmento}>
                  {opcion('Todo el servicio', b.iva_modo === 'todo', () => borradorV7.actualizar({ iva_modo: 'todo' }), 'iva-modo-todo')}
                  {opcion('Solo mano de obra', b.iva_modo === 'solo_mano_obra', () => borradorV7.actualizar({ iva_modo: 'solo_mano_obra' }), 'iva-modo-solo-mo')}
                </View>
                <TextoMinimal size={13} color={MINIMAL.secundario}>
                  {b.iva_modo === 'solo_mano_obra'
                    ? 'El IVA 19% aplica solo a la mano de obra. Los repuestos se cobran al precio final sin desglose de IVA.'
                    : 'El IVA 19% se desglosa sobre el total del servicio (mano de obra y repuestos).'}
                </TextoMinimal>
              </View>
              <View style={s.fila}>
                <TextoMinimal peso="semi" size={15}>Comentario del taller</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario}>opcional</TextoMinimal>
              </View>
              <TextInput value={b.comentario} onChangeText={(t) => borradorV7.actualizar({ comentario: t })} onFocus={desplazarAlFoco} multiline placeholder="Escribe un comentario" placeholderTextColor="#8E8E95" style={[s.input, s.comentario]} accessibilityLabel="Comentario del taller" testID="descuento-comentario" />
              <View style={s.tarjeta}>
                {fila('Mano de obra · ' + b.mano_obra.length + (b.mano_obra.length === 1 ? ' ítem' : ' ítems'), formatoCLP(c?.mano_obra_con_iva ?? 0))}
                {fila('Repuestos · ' + b.repuestos.length + (b.repuestos.length === 1 ? ' ítem' : ' ítems'), formatoCLP(c?.repuestos_con_iva ?? 0))}
                {fila('Subtotal', formatoCLP(c?.subtotal_con_iva ?? 0))}
                {c && c.descuento_con_iva > 0 ? fila(d.base === 'mano_obra' ? 'Descuento en mano de obra' : 'Descuento en el total', '−' + formatoCLP(c.descuento_con_iva)) : null}
                <View style={s.separador} />
                {fila(soloMo ? 'Neto mano de obra' : 'Neto', c ? formatoCLP(c.neto) : '—')}
                {fila(soloMo ? 'IVA 19% sobre mano de obra' : 'IVA 19% · incluido', c ? formatoCLP(c.iva) : '—')}
                {soloMo && c && (c.repuestos_exentos ?? 0) > 0 ? fila('Repuestos (sin IVA)', formatoCLP(c.repuestos_exentos ?? 0)) : null}
                <View style={s.separador} />
                {fila('Total recalculado', c ? formatoCLP(c.total_con_iva) : '—', true)}
              </View>
              <TextoMinimal size={13} color={MINIMAL.secundario} style={s.centro}>{'Antes: ' + formatoCLP(b.original.total_guardado) + ' · Guardar no envía al cliente'}</TextoMinimal>
              {invalido ? <TextoMinimal size={14} color="#E58A8A">{invalido}</TextoMinimal> : null}
              {error ? <TextoMinimal size={14} color="#E58A8A">{error}</TextoMinimal> : null}
            </>
          )}
        </ScrollView>
        {listo && b ? (
          <View style={s.pie}>
            <BotonEnCurso titulo="Guardar cambios" tituloEnCurso="Guardando…" enCurso={guardando} deshabilitado={!b.original.editable || !!invalido || !borradorV7.sucio()} onPress={() => { void guardar().then((ok) => { if (ok) { permitir.current = true; router.back(); } }); }} testID="descuento-guardar" />
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <HojaSinGuardar salida={salida} setSalida={setSalida} permitir={permitir} b={b} guardando={guardando} onGuardar={guardar} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  contenido: { padding: 20, gap: 12, paddingBottom: 32 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 10 },
  segmento: { flexDirection: 'row', backgroundColor: '#1F1F23', borderRadius: 24, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segActivo: { backgroundColor: MINIMAL.tinta },
  input: { minHeight: 52, width: 104, flexShrink: 1, borderRadius: 14, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 12, color: MINIMAL.tinta, fontSize: 16, outlineStyle: 'none' as never },
  comentario: { minHeight: 84, width: '100%', paddingTop: 12, textAlignVertical: 'top' },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: '#2E2E33' },
  centro: { textAlign: 'center' },
  pastilla: { borderRadius: 14, backgroundColor: '#2A2416', paddingHorizontal: 10, paddingVertical: 6 },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  enlace: { minHeight: 44, justifyContent: 'center' },
});
