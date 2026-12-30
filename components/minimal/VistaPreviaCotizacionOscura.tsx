import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { TextoMinimal } from '@/components/minimal/base';
import { DesgloseCotizacionMinimal } from '@/components/minimal/DesgloseCotizacionMinimal';
import { BloqueSkeletonMinimal } from '@/components/minimal/CotizadorSkeletonMinimal';
import { MINIMAL } from '@/components/minimal/tokens';
import { resolverManoObraLineas, type VistaPreviaPublica } from '@/services/cotizacionCanalService';
import type { FuenteDesglose } from '@/utils/desgloseCotizacionMinimal';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { visibleAlCliente } from '@/utils/decisionCotizador';

type Props = {
  visible: boolean;
  doc: VistaPreviaPublica | null;
  loading: boolean;
  error: string | null;
  esActualizacion: boolean;
  esEstimacion: boolean;
  puedeEnviar: boolean;
  enviando: boolean;
  onClose: () => void;
  onEnviar: () => void;
};

function rango(min: unknown, max: unknown, fallback: unknown): string {
  const a = Math.round(Number(min) || 0);
  const b = Math.round(Number(max) || 0);
  if (a > 0 && b > 0 && a !== b) return formatearMontoCLP(a) + ' – ' + formatearMontoCLP(b);
  return formatearMontoCLP(b || a || Math.round(Number(fallback) || 0));
}

/** Vista previa para el cliente en el estilo minimalista oscuro (vistas nuevas). */
export function VistaPreviaCotizacionOscura({
  visible,
  doc,
  loading,
  error,
  esActualizacion,
  esEstimacion,
  puedeEnviar,
  enviando,
  onClose,
  onEnviar,
}: Props) {
  const vehiculo = [doc?.vehiculo_marca, doc?.vehiculo_modelo, doc?.vehiculo_anio].filter(Boolean).join(' ');
  const cliente = doc?.cliente?.nombre || doc?.cliente_nombre || '';
  const titulo = esEstimacion
    ? 'Vista previa de la estimación'
    : esActualizacion
      ? 'Vista previa de la actualización'
      : 'Vista previa de la cotización';
  const fuente = doc as unknown as FuenteDesglose | null;

  const moLineas = doc
    ? resolverManoObraLineas({
        mano_obra_lineas: doc.mano_obra_lineas as never,
        mano_obra_clp: doc.mano_obra_clp ?? 0,
        servicio_nombre: doc.servicio_nombre ?? '',
      }).filter((l) => l.monto_clp > 0)
    : [];
  const reps = (Array.isArray(doc?.repuestos) ? doc!.repuestos! : []).filter((r) => visibleAlCliente(r as never));

  return (
    <BottomSheet visible={visible} onClose={onClose} stickyFooter style={s.sheet}>
      <View testID="vista-previa-oscura">
        <TextoMinimal size={13} color={MINIMAL.apagado}>Así la ve el cliente</TextoMinimal>
        <TextoMinimal peso="semi" size={22} style={s.titulo}>{titulo}</TextoMinimal>
        <TextoMinimal size={14} color={MINIMAL.tenue} style={s.hint}>
          {esEstimacion
            ? 'El cliente verá rangos y techo, no un precio cerrado.'
            : 'Revisa el detalle y el desglose antes de enviarla.'}
        </TextoMinimal>
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.scrollInner} showsVerticalScrollIndicator={false}>
        {loading ? (
          <BloqueSkeletonMinimal lineas={4} etiqueta="Armando vista previa…" />
        ) : error ? (
          <TextoMinimal color={MINIMAL.tenue}>{error}</TextoMinimal>
        ) : doc && fuente ? (
          <View style={s.card}>
            <TextoMinimal size={13} color={MINIMAL.apagado}>Cotización de</TextoMinimal>
            <TextoMinimal peso="semi" size={18}>{doc.taller?.nombre || 'Tu taller'}</TextoMinimal>
            {cliente ? (
              <View style={s.bloque}>
                <TextoMinimal size={13} color={MINIMAL.apagado}>Cliente</TextoMinimal>
                <TextoMinimal size={16}>{cliente}</TextoMinimal>
              </View>
            ) : null}
            <View style={s.bloque}>
              <TextoMinimal size={13} color={MINIMAL.apagado}>Vehículo</TextoMinimal>
              <TextoMinimal size={16}>
                {(vehiculo || 'Vehículo') + (doc.vehiculo_patente ? ' · ' + doc.vehiculo_patente : '')}
              </TextoMinimal>
              <TextoMinimal size={13} color={MINIMAL.tenue}>
                {doc.modalidad === 'domicilio' ? 'A domicilio' : 'En taller'}
              </TextoMinimal>
            </View>

            <View style={s.bloque}>
              <TextoMinimal size={13} color={MINIMAL.apagado}>Detalle</TextoMinimal>
              {doc.servicio_nombre ? (
                <TextoMinimal size={16} color={MINIMAL.secundario}>{doc.servicio_nombre}</TextoMinimal>
              ) : null}
              {esEstimacion ? (
                <>
                  {moLineas.map((l) => (
                    <View key={l.id || l.nombre} style={s.fila}>
                      <TextoMinimal size={16} style={s.flex}>{l.nombre}</TextoMinimal>
                      <TextoMinimal peso="medio" size={16}>{formatearMontoCLP(l.monto_clp)}</TextoMinimal>
                    </View>
                  ))}
                  {reps.map((r, i) => {
                    const q = Number(r.cantidad) || 1;
                    return (
                      <View key={(r.nombre || '') + i} style={s.fila}>
                        <TextoMinimal size={16} style={s.flex}>{r.nombre || 'Repuesto'}</TextoMinimal>
                        <TextoMinimal peso="medio" size={16}>
                          {rango(Number(r.precio_min_clp) * q, Number(r.precio_max_clp) * q, q * (Number(r.precio_unitario_clp) || 0))}
                        </TextoMinimal>
                      </View>
                    );
                  })}
                </>
              ) : (
                <DesgloseCotizacionMinimal cotizacion={fuente} soloGrupos testID="vista-previa-desglose" />
              )}
            </View>

            {doc.notas_cotizacion ? (
              <View style={s.bloque}>
                <TextoMinimal size={13} color={MINIMAL.apagado}>Notas</TextoMinimal>
                <TextoMinimal size={14} color={MINIMAL.secundario}>{doc.notas_cotizacion}</TextoMinimal>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {doc && !loading && !error && fuente ? (
        <View style={s.totales} testID="vista-previa-total">
          {esEstimacion ? (
            <View style={s.fila}>
              <TextoMinimal peso="semi" size={17} style={s.flex}>Total estimado</TextoMinimal>
              <TextoMinimal peso="semi" size={20}>
                {rango(doc.total_min_clp, doc.total_max_clp, doc.total_clp)}
              </TextoMinimal>
            </View>
          ) : (
            <DesgloseCotizacionMinimal cotizacion={fuente} soloTotales testID="vista-previa-totales" />
          )}
        </View>
      ) : null}

      <View style={s.footer}>
        <Pressable
          onPress={onClose}
          disabled={enviando}
          style={({ pressed }) => [s.btn, s.btnSec, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Seguir editando"
        >
          <TextoMinimal peso="semi" size={16}>Seguir editando</TextoMinimal>
        </Pressable>
        {puedeEnviar ? (
          <Pressable
            onPress={onEnviar}
            disabled={enviando || loading || !doc}
            style={({ pressed }) => [s.btn, s.btnPri, pressed && s.pressed, (enviando || loading || !doc) && s.disabled]}
            accessibilityRole="button"
            accessibilityLabel={esEstimacion ? 'Enviar estimación' : esActualizacion ? 'Enviar actualización' : 'Enviar cotización'}
          >
            {enviando ? (
              <ActivityIndicator color={MINIMAL.sobreBlanco} />
            ) : (
              <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                {esEstimacion ? 'Enviar estimación' : esActualizacion ? 'Enviar actualización' : 'Enviar cotización'}
              </TextoMinimal>
            )}
          </Pressable>
        ) : (
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [s.btn, s.btnPri, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
          >
            <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>Cerrar</TextoMinimal>
          </Pressable>
        )}
      </View>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  sheet: { backgroundColor: MINIMAL.fondo, maxWidth: 560 },
  titulo: { marginTop: 2 },
  hint: { marginTop: 4, marginBottom: 12 },
  scroll: { maxHeight: 420, flexGrow: 1, flexShrink: 1, minHeight: 0 },
  scrollInner: { paddingBottom: 20 },
  centro: { paddingVertical: 32, alignItems: 'center' },
  card: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: 16,
    gap: 4,
  },
  bloque: { marginTop: 12, gap: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  flex: { flex: 1, minWidth: 0 },
  totales: { paddingTop: 12, paddingBottom: 4 },
  footer: { flexDirection: 'row', gap: 10, paddingTop: 12 },
  btn: { flex: 1, minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  btnSec: { backgroundColor: MINIMAL.accionSecundaria },
  btnPri: { backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
});
