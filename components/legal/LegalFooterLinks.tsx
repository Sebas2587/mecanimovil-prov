import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { institutionalTextStyle } from '@/app/design-system/styles/institutionalTypography';
import { COLORS } from '@/app/design-system/tokens';

type Props = {
  textStyle?: object;
  linkStyle?: object;
  variant?: 'footer' | 'register' | 'consent';
  mostrarMotivo?: boolean;
};

const I = COLORS.institutional;

export default function LegalFooterLinks({
  textStyle,
  linkStyle,
  variant = 'footer',
  mostrarMotivo = false,
}: Props) {
  const goTerms = () => router.push('/terminos');
  const goPrivacy = () => router.push('/politica-privacidad');

  const linkBase = institutionalTextStyle('navLink', I.primary);

  if (variant === 'consent') {
    return (
      <Text style={textStyle}>
        <Text>Acepto </Text>
        <Text style={linkStyle} onPress={goTerms} accessibilityRole="link" accessibilityLabel="Términos de uso">
          términos
        </Text>
        <Text> y </Text>
        <Text style={linkStyle} onPress={goPrivacy} accessibilityRole="link" accessibilityLabel="Política de privacidad">
          privacidad
        </Text>
        <Text>{mostrarMotivo ? ' para continuar' : '.'}</Text>
      </Text>
    );
  }

  if (variant === 'register') {
    return (
      <Text style={textStyle}>
        <Text>Acepto los </Text>
        <Text style={[linkBase, linkStyle]} onPress={goTerms}>
          términos de uso
        </Text>
        <Text> y la </Text>
        <Text style={[linkBase, linkStyle]} onPress={goPrivacy}>
          política de privacidad.
        </Text>
      </Text>
    );
  }

  return (
    <Text style={[styles.footer, textStyle]}>
      <Text>Al continuar, aceptas los </Text>
      <Text style={[linkBase, linkStyle]} onPress={goTerms}>
        Términos de uso
      </Text>
      <Text> y la </Text>
      <Text style={[linkBase, linkStyle]} onPress={goPrivacy}>
        Política de privacidad
      </Text>
      <Text> de MecaniMóvil Proveedores (Ley 21.719).</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  footer: institutionalTextStyle('small', I.muted),
});
