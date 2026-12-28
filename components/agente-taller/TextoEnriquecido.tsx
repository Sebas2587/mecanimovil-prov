import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AGENTE } from '@/design-system/tokens/agente';
import { COLORS } from '@/app/design-system/tokens';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';

const FF = TYPOGRAPHY.fontFamily;
const I = COLORS.institutional;

type Props = {
  texto: string;
  oscuro?: boolean;
};

type Segmento = { texto: string; negrita: boolean };

/** Divide un texto en segmentos planos y negritas (**...**), eliminando asteriscos crudos. */
export function parsearNegritas(linea: string): Segmento[] {
  const resultado: Segmento[] = [];
  const regex = /\*\*([^*]+)\*\*/g;
  let ultimo = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(linea)) !== null) {
    if (match.index > ultimo) {
      resultado.push({ texto: linea.slice(ultimo, match.index), negrita: false });
    }
    resultado.push({ texto: match[1], negrita: true });
    ultimo = regex.lastIndex;
  }
  if (ultimo < linea.length) {
    resultado.push({ texto: linea.slice(ultimo), negrita: false });
  }
  return resultado.length ? resultado : [{ texto: linea, negrita: false }];
}

function LineaInline({
  texto,
  color,
  estiloBase,
}: {
  texto: string;
  color: string;
  estiloBase: object;
}) {
  const segmentos = parsearNegritas(texto);
  return (
    <Text style={[estiloBase, { color }]}>
      {segmentos.map((seg, i) => (
        <Text key={i} style={seg.negrita ? s.negrita : undefined}>
          {seg.texto}
        </Text>
      ))}
    </Text>
  );
}

/**
 * Renderizador limpio de texto enriquecido del Agente.
 * Convierte encabezados (###), separadores (---), listas (* / - / 1.) y negritas (**)
 * para que nunca se muestren símbolos Markdown crudos en pantalla.
 */
export const TextoEnriquecido = React.memo(function TextoEnriquecido({ texto, oscuro = true }: Props) {
  const colorTexto = oscuro ? AGENTE.tinta : I.ink;
  const colorTenue = oscuro ? AGENTE.tenue : I.muted;
  const colorBorde = oscuro ? AGENTE.borde : I.surfaceStrong;

  const lineas = (texto || '').replace(/\r\n/g, '\n').split('\n');

  return (
    <View style={s.contenedor} accessibilityLiveRegion="polite">
      {lineas.map((raw, idx) => {
        const trimmed = raw.trim();
        if (!trimmed) {
          return <View key={idx} style={s.espacio} />;
        }
        if (/^-{3,}$|^_{3,}$|^\*{3,}$/.test(trimmed)) {
          return <View key={idx} style={[s.divisor, { backgroundColor: colorBorde }]} />;
        }
        const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
        if (headingMatch) {
          return (
            <LineaInline
              key={idx}
              texto={headingMatch[1].replace(/\*\*/g, '')}
              color={colorTexto}
              estiloBase={s.encabezado}
            />
          );
        }
        const bulletMatch = raw.match(/^(\s*)[*•-]\s+(.+)$/);
        if (bulletMatch) {
          const sangria = Math.min(bulletMatch[1].length >= 2 ? 12 : 0, 12);
          return (
            <View key={idx} style={[s.listaItem, { paddingLeft: sangria }]}>
              <View style={[s.vineta, { backgroundColor: colorTenue }]} />
              <View style={s.listaTextoWrap}>
                <LineaInline texto={bulletMatch[2]} color={colorTexto} estiloBase={s.cuerpo} />
              </View>
            </View>
          );
        }
        const numMatch = raw.match(/^\s*(\d+)[.)]\s+(.+)$/);
        if (numMatch) {
          return (
            <View key={idx} style={s.listaItem}>
              <Text style={[s.numero, { color: colorTenue }]}>{numMatch[1]}.</Text>
              <View style={s.listaTextoWrap}>
                <LineaInline texto={numMatch[2]} color={colorTexto} estiloBase={s.cuerpo} />
              </View>
            </View>
          );
        }
        return <LineaInline key={idx} texto={trimmed} color={colorTexto} estiloBase={s.cuerpo} />;
      })}
    </View>
  );
});

const s = StyleSheet.create({
  contenedor: { gap: 4, minWidth: 0 },
  espacio: { height: 4 },
  divisor: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  encabezado: { fontFamily: FF.sansSemiBold, fontSize: 14, lineHeight: 20, marginTop: 4 },
  cuerpo: { fontFamily: FF.sansRegular, fontSize: 15, lineHeight: 22, flexShrink: 1 },
  negrita: { fontFamily: FF.sansSemiBold },
  listaItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, minWidth: 0 },
  vineta: { width: 5, height: 5, borderRadius: 2.5, marginTop: 9 },
  numero: { fontFamily: FF.sansMedium, fontSize: 14, lineHeight: 22, minWidth: 16 },
  listaTextoWrap: { flex: 1, minWidth: 0 },
});
