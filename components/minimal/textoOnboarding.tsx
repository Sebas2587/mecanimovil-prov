import React, { useContext } from 'react';
import {
  StyleSheet,
  Text as TextoNativo,
  TextInput as EntradaNativa,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { FuenteMinimalContext } from './base';
import { useFuenteMinimal } from './fuente';
import { MINIMAL_FUENTE } from './tokens';

export function ProveedorFuenteOnboarding({ children }: { children: React.ReactNode }) {
  const inter = useFuenteMinimal();
  return <FuenteMinimalContext.Provider value={inter}>{children}</FuenteMinimalContext.Provider>;
}

function useEstiloInter(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  const inter = useContext(FuenteMinimalContext);
  if (!inter) return style;
  const plano = (StyleSheet.flatten(style) || {}) as TextStyle;
  const familia = plano.fontFamily || '';
  let peso = /600|700|800|SemiBold|Bold/i.test(familia)
    ? 600
    : /500|Medium/i.test(familia)
      ? 500
      : 400;
  const declarado = plano.fontWeight === 'bold' ? 700 : Number(plano.fontWeight);
  if (declarado && declarado > peso) peso = declarado;
  const fontFamily =
    peso >= 700 ? MINIMAL_FUENTE.negrita :
    peso >= 600 ? MINIMAL_FUENTE.semi :
    peso >= 500 ? MINIMAL_FUENTE.medio :
    MINIMAL_FUENTE.regular;
  return [style, { fontFamily, fontWeight: 'normal' }];
}

export function TextoOnboarding({ style, ...props }: TextProps) {
  const estilo = useEstiloInter(style);
  return <TextoNativo {...props} style={estilo} />;
}

export function EntradaOnboarding({ style, ...props }: TextInputProps) {
  const estilo = useEstiloInter(style);
  return <EntradaNativa {...props} style={estilo} />;
}

export function TextoDireccionOnboarding({ activo, style, ...props }: TextProps & { activo: boolean }) {
  const inter = useEstiloInter(style);
  return <TextoNativo {...props} style={activo ? inter : style} />;
}

export function EntradaDireccionOnboarding({ activo, style, ...props }: TextInputProps & { activo: boolean }) {
  const inter = useEstiloInter(style);
  return <EntradaNativa {...props} style={activo ? inter : style} />;
}
