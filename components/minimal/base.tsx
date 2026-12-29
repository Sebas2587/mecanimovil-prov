import React, { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { MINIMAL, MINIMAL_ESTADO, MINIMAL_FUENTE, type TonoEstadoMinimal } from './tokens';

export const FuenteMinimalContext = createContext(false);

type Peso = keyof typeof MINIMAL_FUENTE;

export function TextoMinimal({
  children,
  peso = 'regular',
  size = 15,
  color = MINIMAL.tinta,
  style,
  numberOfLines,
  ...rest
}: {
  children: React.ReactNode;
  peso?: Peso;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  accessibilityRole?: 'header' | 'text';
  testID?: string;
}) {
  const inter = useContext(FuenteMinimalContext);
  return (
    <Text
      {...rest}
      numberOfLines={numberOfLines}
      style={[
        { fontSize: size, color },
        inter ? { fontFamily: MINIMAL_FUENTE[peso] } : { fontWeight: peso === 'regular' ? '400' : peso === 'medio' ? '500' : peso === 'semi' ? '600' : '700' },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function EstadoPildora({ etiqueta, tono }: { etiqueta: string; tono: TonoEstadoMinimal }) {
  const c = MINIMAL_ESTADO[tono];
  return (
    <View style={[s.pildora, { backgroundColor: c.fondo }]}>
      <View style={[s.punto, { backgroundColor: c.texto }]} />
      <TextoMinimal peso="medio" size={13} color={c.texto} numberOfLines={1}>
        {etiqueta}
      </TextoMinimal>
    </View>
  );
}

export function PlacaPatente({ texto }: { texto: string }) {
  return (
    <View style={s.placa}>
      <TextoMinimal peso="semi" size={13} color={MINIMAL.tintaSuave} style={s.placaTexto} numberOfLines={1}>
        {texto}
      </TextoMinimal>
    </View>
  );
}

export function ChipFiltro({
  etiqueta,
  activo,
  onPress,
  testID,
}: {
  etiqueta: string;
  activo: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, activo && s.chipActivo]}
      accessibilityRole="tab"
      accessibilityState={{ selected: activo }}
      testID={testID}
    >
      <TextoMinimal peso={activo ? 'semi' : 'medio'} size={15} color={activo ? MINIMAL.sobreBlanco : MINIMAL.filtro}>
        {etiqueta}
      </TextoMinimal>
    </Pressable>
  );
}

export function BotonIconoMinimal({
  children,
  onPress,
  label,
  activo,
  testID,
  style,
}: {
  children: React.ReactNode;
  onPress: () => void;
  label: string;
  activo?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.icono, activo && s.iconoActivo, style]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(activo) }}
      testID={testID}
    >
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  pildora: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 14,
    flexShrink: 1,
  },
  punto: { width: 6, height: 6, borderRadius: 3 },
  placa: {
    backgroundColor: MINIMAL.elevado,
    borderWidth: 1,
    borderColor: MINIMAL.bordePlaca,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    flexShrink: 0,
  },
  placaTexto: { letterSpacing: 1 },
  chip: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    backgroundColor: MINIMAL.chip,
  },
  chipActivo: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#17171A',
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
  iconoActivo: {
    backgroundColor: MINIMAL.blanco,
    borderColor: MINIMAL.blanco,
  },
});
