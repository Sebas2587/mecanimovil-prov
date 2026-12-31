import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CabeceraV7 } from '@/components/v7/CabeceraV7';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { ESTADO_TEXTO, fechaCorta, fichaV7, patenteVisible, type Edicion } from '@/services/fichaEdicionV7Service';
import { formatoCLP, mensajeErrorApi } from '@/services/registroPreciosV7Service';

export default function DetalleTrabajoV7() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [d, setD] = useState<Edicion | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fichaV7.detalle(Number(id)).then(setD).catch((e) => setError(mensajeErrorApi(e, 'No pudimos cargar el detalle.')));
  }, [id]);
  const linea = (k: string, v: string, fuerte = false) => (
    <View style={s.fila} key={k}>
      <TextoMinimal size={fuerte ? 16 : 15} peso={fuerte ? 'semi' : 'regular'} style={s.flex}>{k}</TextoMinimal>
      <TextoMinimal size={fuerte ? 24 : 15} peso={fuerte ? 'semi' : 'regular'} color={fuerte ? MINIMAL.tinta : MINIMAL.secundario}>{v}</TextoMinimal>
    </View>
  );
  const c = d?.calculo;
  return (
    <SafeAreaView style={s.pantalla}>
      <CabeceraV7 titulo={'Cotización N.º\u00a0' + (d?.numero ?? '')} onVolver={() => router.back()} derecha={d ? <TextoMinimal size={13} color={d.estado === 'aceptada' ? '#6FCF97' : MINIMAL.secundario}>{'● ' + (ESTADO_TEXTO[d.estado] || d.estado)}</TextoMinimal> : null} testID="detalle-volver" />
      <ScrollView contentContainerStyle={s.contenido}>
        {error ? <TextoMinimal size={15} color="#E58A8A">{error}</TextoMinimal> : null}
        {d ? (
          <>
            <TextoMinimal peso="semi" size={32}>{d.titulo || 'Cotización'}</TextoMinimal>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {d.vehiculo.patente ? (
                <Pressable onPress={() => router.push(('/ficha-vehiculo?patente=' + encodeURIComponent(d.vehiculo.patente)) as never)} style={s.patenteEnlace} accessibilityRole="link" accessibilityLabel={'Ver ficha del vehículo ' + patenteVisible(d.vehiculo.patente)} testID="detalle-ficha-vehiculo">
                  <TextoMinimal peso="semi" size={14}>{patenteVisible(d.vehiculo.patente)}</TextoMinimal>
                </Pressable>
              ) : null}
              <TextoMinimal size={15} color={MINIMAL.secundario}>{[d.vehiculo.marca, d.vehiculo.modelo, d.vehiculo.anio].filter(Boolean).join(' ')}</TextoMinimal>
            </View>
            <TextoMinimal size={14} color={MINIMAL.secundario}>{fechaCorta(d.fecha)}</TextoMinimal>
            <View style={s.tarjeta}>
              {d.mano_obra.length ? <TextoMinimal size={14} color={MINIMAL.secundario}>Mano de obra</TextoMinimal> : null}
              {d.mano_obra.map((i) => linea(i.nombre + (i.cantidad > 1 ? ' · ' + i.cantidad : ''), formatoCLP(i.subtotal_con_iva)))}
              {d.repuestos.length ? <TextoMinimal size={14} color={MINIMAL.secundario}>Repuestos</TextoMinimal> : null}
              {d.repuestos.map((i) => linea(i.nombre + ' · ' + i.cantidad + (i.unidad ? ' ' + i.unidad : ''), formatoCLP(i.subtotal_con_iva)))}
              <View style={s.separador} />
              {c && c.descuento_con_iva > 0 ? linea('Descuento', '−' + formatoCLP(c.descuento_con_iva)) : null}
              {linea(c?.iva_modo === 'solo_mano_obra' ? 'Neto mano de obra' : 'Neto', c ? formatoCLP(c.neto) : '—')}
              {linea(c?.iva_modo === 'solo_mano_obra' ? 'IVA 19% sobre mano de obra' : 'IVA 19% · incluido', c ? formatoCLP(c.iva) : '—')}
              {c?.iva_modo === 'solo_mano_obra' && (c.repuestos_exentos ?? 0) > 0 ? linea('Repuestos (sin IVA)', formatoCLP(c.repuestos_exentos ?? 0)) : null}
              <View style={s.separador} />
              {linea('Total', c ? formatoCLP(c.total_con_iva) : '—', true)}
            </View>
            {d.comentario ? (
              <View style={s.tarjeta}>
                <TextoMinimal size={14} color={MINIMAL.secundario}>Comentario del taller</TextoMinimal>
                <TextoMinimal size={15}>{d.comentario}</TextoMinimal>
              </View>
            ) : null}
            <TextoMinimal size={13} color={MINIMAL.secundario} style={s.centro}>{c?.iva_modo === 'solo_mano_obra' ? 'IVA 19% aplicado solo sobre mano de obra. Repuestos al precio final sin desglose de IVA.' : 'Montos con IVA incluido. Los precios pueden haber cambiado.'}</TextoMinimal>
          </>
        ) : null}
      </ScrollView>
      {d?.editable ? (
        <View style={s.pie}>
          <Pressable onPress={() => { router.push((`/editar-cotizacion?id=${d.id}`) as never); }} style={s.boton} accessibilityRole="button" testID="detalle-editar">
            <TextoMinimal peso="semi" size={17} color={MINIMAL.fondo}>Editar cotización</TextoMinimal>
          </Pressable>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  patenteEnlace: { minHeight: 44, justifyContent: 'center', borderWidth: 1, borderColor: '#3A3A40', borderRadius: 10, paddingHorizontal: 10 },
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  contenido: { padding: 20, gap: 10, paddingBottom: 32 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 8, marginTop: 6 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: '#2E2E33' },
  centro: { textAlign: 'center' },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  boton: { minHeight: 56, borderRadius: 28, backgroundColor: MINIMAL.tinta, alignItems: 'center', justifyContent: 'center' },
});
