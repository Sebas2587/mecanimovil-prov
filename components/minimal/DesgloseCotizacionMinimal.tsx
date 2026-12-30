import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { TextoMinimal } from '@/components/minimal/base';
import { haptics } from '@/utils/haptics';
import { MINIMAL } from '@/components/minimal/tokens';
import { useVerMontos } from '@/hooks/useVerMontos';
import { desglosePrecioCotizacion, type FuenteDesglose, type GrupoDesglose } from '@/utils/desgloseCotizacionMinimal';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';

const DURACION = 220;

type Paleta = {
  tinta: string;
  secundario: string;
  apagado: string;
  tenue: string;
  borde: string;
  alerta: string;
};

const OSCURO: Paleta = {
  tinta: MINIMAL.tinta,
  secundario: '#E4E4E7',
  apagado: MINIMAL.apagado,
  tenue: MINIMAL.tenue,
  borde: MINIMAL.borde,
  alerta: '#E2C27A',
};

const CLARO: Paleta = {
  tinta: '#111113',
  secundario: '#27272A',
  apagado: '#6B6B73',
  tenue: '#52525B',
  borde: 'rgba(0,0,0,0.08)',
  alerta: '#8A6A1F',
};

export type SeccionDesplegableProps = {
  titulo: string;
  cantidad: number;
  subtotalTexto?: string | null;
  /** Varios ítems: la sección se puede abrir y cerrar. */
  desplegable: boolean;
  inicialAbierta: boolean;
  tono?: 'oscuro' | 'claro';
  testID?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  sinBorde?: boolean;
};

/**
 * Grupo de ítems (Mano de obra, Repuestos…) que se abre y cierra al tocar el
 * encabezado, con chevron que rota y animación de alto y opacidad. Un
 * deslizamiento vertical corto sobre el encabezado también lo abre o cierra.
 */
export function SeccionDesplegableMinimal({
  titulo,
  cantidad,
  subtotalTexto,
  desplegable,
  inicialAbierta,
  tono = 'oscuro',
  testID,
  children,
  style,
  sinBorde = false,
}: SeccionDesplegableProps) {
  const p = tono === 'claro' ? CLARO : OSCURO;
  const reducir = useReducedMotion();
  const [abierta, setAbierta] = useState(!desplegable || inicialAbierta);
  const abiertaSV = useSharedValue(abierta ? 1 : 0);
  const alto = useSharedValue(0);
  const medido = useSharedValue(0);

  useEffect(() => {
    if (!desplegable) {
      setAbierta(true);
      abiertaSV.value = 1;
    }
  }, [desplegable, abiertaSV]);

  const animar = useCallback(
    (abrir: boolean) => {
      setAbierta(abrir);
      const destino = abrir ? 1 : 0;
      if (reducir) {
        abiertaSV.value = destino;
        return;
      }
      abiertaSV.value = withTiming(destino, { duration: DURACION, easing: Easing.out(Easing.cubic) });
    },
    [abiertaSV, reducir],
  );

  const alternar = useCallback(() => animar(!abierta), [abierta, animar]);

  const onLayout = (e: LayoutChangeEvent) => {
    const h = Math.ceil(e.nativeEvent.layout.height);
    if (h > 0) {
      alto.value = h;
      medido.value = 1;
    }
  };

  const estiloContenido = useAnimatedStyle(() => {
    if (!desplegable) return { opacity: 1 };
    if (!medido.value) return { opacity: abiertaSV.value, height: abiertaSV.value ? undefined : 0 };
    return { height: alto.value * abiertaSV.value, opacity: abiertaSV.value };
  });

  const estiloChevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${abiertaSV.value * 180}deg` }],
  }));

  const resumen = `${cantidad} ${cantidad === 1 ? 'ítem' : 'ítems'}`;
  const encabezado = (
    <View style={s.encabezado}>
      <View style={s.flex}>
        <TextoMinimal peso="medio" size={13} color={p.apagado}>
          {titulo}
        </TextoMinimal>
        {desplegable ? (
          <TextoMinimal size={13} color={p.apagado} style={s.resumen}>
            {resumen}
          </TextoMinimal>
        ) : null}
      </View>
      {desplegable && subtotalTexto ? (
        <TextoMinimal peso="medio" size={15} color={p.secundario} style={s.tabular}>
          {subtotalTexto}
        </TextoMinimal>
      ) : null}
      {desplegable ? (
        <Animated.View style={estiloChevron}>
          <Ionicons name="chevron-down" size={18} color={p.apagado} />
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <View style={[s.seccion, sinBorde ? s.sinBorde : { borderTopColor: p.borde }, style]} testID={testID}>
      {desplegable ? (
          <Pressable
            onPress={() => {
              haptics.seleccion();
              alternar();
            }}
            style={({ pressed }) => [s.encabezadoToque, pressed ? s.encabezadoPresionado : null]}
            accessibilityRole="button"
            accessibilityState={{ expanded: abierta }}
            accessibilityLabel={`${titulo}, ${resumen}${abierta ? ', abierto' : ', cerrado'}`}
            accessibilityHint={abierta ? 'Toca para ocultar los ítems' : 'Toca para ver los ítems'}
            testID={testID ? `${testID}-encabezado` : undefined}
          >
            {encabezado}
          </Pressable>
      ) : (
        <View style={s.encabezadoToque}>{encabezado}</View>
      )}
      <Animated.View
        style={[s.contenido, estiloContenido]}
        pointerEvents={abierta ? 'auto' : 'none'}
        accessibilityElementsHidden={!abierta}
        importantForAccessibility={abierta ? 'auto' : 'no-hide-descendants'}
        testID={testID ? `${testID}-contenido` : undefined}
      >
        <View onLayout={onLayout} style={s.medida}>
          {children}
        </View>
      </Animated.View>
    </View>
  );
}

function FilaItem({ item, p, verMontos }: { item: GrupoDesglose['items'][number]; p: Paleta; verMontos: boolean }) {
  return (
    <View style={s.fila}>
      <View style={s.flex}>
        <TextoMinimal size={16} color={p.secundario}>
          {item.nombre}
        </TextoMinimal>
        {item.detalle ? (
          <TextoMinimal size={13} color={p.apagado} style={s.resumen}>
            {item.detalle}
          </TextoMinimal>
        ) : null}
      </View>
      {verMontos ? (
        <TextoMinimal
          peso="medio"
          size={16}
          color={item.monto == null && !item.nota ? p.alerta : p.tinta}
          style={s.tabular}
        >
          {item.nota ?? (item.monto == null ? 'Sin precio' : formatearMontoCLP(item.monto))}
        </TextoMinimal>
      ) : null}
    </View>
  );
}

function FilaMonto({
  etiqueta,
  valor,
  p,
  fuerte,
  testID,
}: {
  etiqueta: string;
  valor: string;
  p: Paleta;
  fuerte?: boolean;
  testID?: string;
}) {
  return (
    <View style={s.filaMonto}>
      <TextoMinimal size={fuerte ? 17 : 15} peso={fuerte ? 'medio' : 'regular'} color={fuerte ? p.tinta : p.tenue} style={s.flex}>
        {etiqueta}
      </TextoMinimal>
      <TextoMinimal
        size={fuerte ? 20 : 15}
        peso={fuerte ? 'semi' : 'medio'}
        color={fuerte ? p.tinta : p.secundario}
        style={s.tabular}
        testID={testID}
      >
        {valor}
      </TextoMinimal>
    </View>
  );
}

export type DesgloseCotizacionProps = {
  cotizacion: FuenteDesglose;
  /** Resultado del cotizador: secciones abiertas para revisar y editar. */
  expandidoPorDefecto?: boolean;
  tono?: 'oscuro' | 'claro';
  /** Contenido propio de cada grupo (p. ej. filas editables del cotizador). */
  renderGrupo?: (grupo: GrupoDesglose) => React.ReactNode;
  /** Reemplaza la fila grande de total (p. ej. el total del cotizador). */
  ocultarTotal?: boolean;
  /** Solo el desglose de montos, sin los grupos de ítems. */
  soloTotales?: boolean;
  /** Solo los grupos de ítems, sin el desglose de montos. */
  soloGrupos?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Ítems por grupo (desplegables si la cotización tiene varios) y desglose del
 * precio siempre visible: subtotal, descuento con alcance, IVA y total.
 */
export function DesgloseCotizacionMinimal({
  cotizacion,
  expandidoPorDefecto = false,
  tono = 'oscuro',
  renderGrupo,
  ocultarTotal = false,
  soloTotales = false,
  soloGrupos = false,
  testID = 'desglose-cotizacion',
  style,
}: DesgloseCotizacionProps) {
  const p = tono === 'claro' ? CLARO : OSCURO;
  const verMontos = useVerMontos();
  const d = desglosePrecioCotizacion(cotizacion);
  const totalItems = d.grupos.reduce((a, g) => a + g.cantidad, 0);
  const varios = totalItems > 1;

  return (
    <View style={style} testID={testID}>
      {(soloTotales ? [] : d.grupos).map((g, i) => (
        <SeccionDesplegableMinimal
          key={g.id}
          sinBorde={i === 0}
          titulo={g.titulo}
          cantidad={g.cantidad}
          subtotalTexto={
            !verMontos || g.id === 'sugeridos'
              ? null
              : g.subtotal == null
                ? 'Sin precio'
                : formatearMontoCLP(g.subtotal)
          }
          desplegable={varios && g.cantidad > 0}
          inicialAbierta={expandidoPorDefecto}
          tono={tono}
          testID={`${testID}-${g.id}`}
        >
          {renderGrupo
            ? renderGrupo(g)
            : g.items.map((it) => <FilaItem key={it.id} item={it} p={p} verMontos={verMontos} />)}
        </SeccionDesplegableMinimal>
      ))}

      {verMontos && !soloGrupos ? (
        <View style={[s.totales, { borderTopColor: p.borde }]} testID={`${testID}-totales`}>
          {d.subtotal != null && (d.descuentoClp > 0 || d.grupos.length > 1) ? (
            <FilaMonto etiqueta="Subtotal (IVA incl.)" valor={formatearMontoCLP(d.subtotal)} p={p} testID={`${testID}-subtotal`} />
          ) : null}
          {d.descuentoClp > 0 && d.descuentoEtiqueta ? (
            <FilaMonto
              etiqueta={d.descuentoEtiqueta}
              valor={`−${formatearMontoCLP(d.descuentoClp)}`}
              p={p}
              testID={`${testID}-descuento`}
            />
          ) : null}
          {d.ivaIncluido && d.neto != null && d.iva != null ? (
            <>
              <FilaMonto etiqueta="Neto" valor={formatearMontoCLP(d.neto)} p={p} testID={testID + '-neto'} />
              <FilaMonto etiqueta="IVA 19% (incluido)" valor={formatearMontoCLP(d.iva)} p={p} testID={testID + '-iva'} />
            </>
          ) : d.ivaIncluido ? (
            <FilaMonto etiqueta="IVA" valor="Incluido" p={p} testID={testID + '-iva'} />
          ) : null}
          {d.recargoDomicilioIncluido ? (
            <TextoMinimal size={13} color={p.apagado} testID={`${testID}-recargo`}>
              {`La mano de obra incluye recargo a domicilio de ${formatearMontoCLP(d.recargoDomicilioIncluido)}`}
            </TextoMinimal>
          ) : null}
          {!ocultarTotal ? (
            d.completos ? (
              <FilaMonto etiqueta="Total" valor={d.totalTexto} p={p} fuerte testID={`${testID}-total`} />
            ) : (
              <FilaMonto
                etiqueta="Total incompleto"
                valor={d.parcialTexto ? `${d.parcialTexto} conocido` : 'Incompleto'}
                p={p}
                fuerte
                testID={`${testID}-total`}
              />
            )
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  seccion: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4 },
  sinBorde: { borderTopWidth: 0 },
  encabezadoPresionado: { opacity: 0.55 },
  encabezadoToque: { minHeight: 44, justifyContent: 'center' },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  flex: { flex: 1, minWidth: 0 },
  resumen: { marginTop: 2 },
  tabular: { fontVariant: ['tabular-nums'] },
  contenido: { overflow: 'hidden' },
  medida: { paddingBottom: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 40 },
  totales: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 },
  filaMonto: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
});
