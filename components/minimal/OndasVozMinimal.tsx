import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MINIMAL } from '@/components/minimal/tokens';

/**
 * Ondas de voz sobrias (estilo Grok Bot) impulsadas por el volumen real del micrófono.
 * - En silencio (niveles ~0), las barras quedan bajas (4 px) y casi quietas.
 * - Si reducir=true (prefers-reduced-motion), muestra una barra calmada sin oscilación rápida.
 * - Si niveles=null (ej. iOS Safari donde getUserMedia competiría por el micrófono),
 *   muestra solo un punto discreto y nunca finge niveles de volumen.
 */
export function OndasVozMinimal({
  niveles,
  reducir = false,
}: {
  niveles: number[] | null;
  reducir?: boolean;
}) {
  if (niveles === null) {
    return (
      <View
        style={styles.puntoWrap}
        testID="cotizador-minimal-ondas-sin-nivel"
        accessibilityLabel="Escuchando"
      >
        <View style={styles.punto} />
      </View>
    );
  }

  const promedio = niveles.length
    ? niveles.reduce((acc, v) => acc + v, 0) / niveles.length
    : 0;

  if (reducir) {
    const pct = Math.round(14 + Math.min(1, promedio) * 86);
    const ancho = (String(pct) + '%') as `${number}%`;
    return (
      <View
        style={styles.barraReducidaPista}
        testID="cotizador-minimal-ondas-reducidas"
        accessibilityLabel="Nivel real de micrófono"
      >
        <View
          style={[
            styles.barraReducidaRelleno,
            { width: ancho, opacity: promedio > 0.04 ? 0.9 : 0.32 },
          ]}
        />
      </View>
    );
  }

  const centro = (niveles.length - 1) / 2;
  return (
    <View
      style={styles.fila}
      testID="cotizador-minimal-ondas-voz"
      accessibilityLabel="Nivel de voz del micrófono"
    >
      {niveles.map((nivel, idx) => {
        const clamped = Math.max(0, Math.min(1, nivel));
        const dist = centro > 0 ? Math.abs(idx - centro) / centro : 0;
        const factor = 1 - dist * 0.25;
        const height = Math.round(4 + clamped * factor * 18);
        const opacity = clamped > 0.03 ? 0.48 + clamped * 0.47 : 0.28;
        return (
          <View
            key={idx}
            testID={'cotizador-minimal-onda-barra-' + String(idx)}
            style={[styles.barra, { height, opacity }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 22,
  },
  barra: {
    width: 3,
    borderRadius: 2,
    backgroundColor: MINIMAL.tinta,
  },
  puntoWrap: {
    width: 14,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  punto: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: MINIMAL.tinta,
    opacity: 0.85,
  },
  barraReducidaPista: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: MINIMAL.borde,
    overflow: 'hidden',
  },
  barraReducidaRelleno: {
    height: 4,
    borderRadius: 2,
    backgroundColor: MINIMAL.tinta,
  },
});
