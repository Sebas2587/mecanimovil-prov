import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { MINIMAL, MINIMAL_ESPACIO as E, MINIMAL_FUENTE, MINIMAL_MEDIDA as M, MINIMAL_TEXTO as T } from './tokens';
import { useFuenteMinimal } from './fuente';

type Props = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  progress?: { current: number; total: number };
  marca?: React.ReactNode;
  distribuir?: boolean;
};

/** Encabezado común de ingreso, alta del taller y equipo. */
export default function EncabezadoMinimal({
  title,
  subtitle,
  onBack,
  backLabel = 'Volver',
  progress,
  marca,
  distribuir = false,
}: Props) {
  const inter = useFuenteMinimal();
  const progreso = progress ? Math.min(100, Math.max(0, (progress.current / progress.total) * 100)) : 0;
  const fuente = (tipo: keyof typeof MINIMAL_FUENTE, peso: '400' | '600') =>
    inter ? { fontFamily: MINIMAL_FUENTE[tipo] } : { fontFamily: undefined, fontWeight: peso };

  return (
    <View style={[s.contenedor, distribuir && s.distribuido]} testID="encabezado-minimal">
      <View style={s.barra}>
        <View style={s.izquierda}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              style={({ pressed }) => [s.volver, pressed && s.presionado]}
              accessibilityRole="button"
              accessibilityLabel={backLabel}
              testID="encabezado-volver"
            >
              <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
            </Pressable>
          ) : null}
          {marca}
        </View>
        {progress ? (
          <Text style={[s.progresoTexto, fuente('regular', '400')]}>
            Paso {progress.current} de {progress.total}
          </Text>
        ) : null}
      </View>

      {distribuir ? <View style={s.aire} /> : null}

      {progress ? (
        <View
          style={s.progreso}
          accessibilityRole="progressbar"
          accessibilityLabel={'Paso ' + progress.current + ' de ' + progress.total}
          accessibilityValue={{ min: 0, max: progress.total, now: progress.current }}
        >
          <View style={[s.progresoRelleno, { width: `${progreso}%` as `${number}%` }]} />
        </View>
      ) : null}

      <Text accessibilityRole="header" style={[s.titulo, fuente('semi', '600')]} testID="encabezado-titulo">
        {title}
      </Text>
      {subtitle ? <Text style={[s.subtitulo, fuente('regular', '400')]}>{subtitle}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { alignItems: 'stretch', marginBottom: E.xxxl },
  distribuido: { flexGrow: 1, flexBasis: 'auto' },
  aire: { flexGrow: 1, minHeight: E.sm },
  barra: { minHeight: M.controlMinimo, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: E.md },
  izquierda: { flexDirection: 'row', alignItems: 'center', gap: E.lg },
  volver: {
    width: M.controlMinimo,
    height: M.controlMinimo,
    borderRadius: M.controlMinimo / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: MINIMAL.tarjeta,
  },
  presionado: { opacity: 0.78 },
  progresoTexto: { ...T.secundario },
  progreso: { height: M.progreso, backgroundColor: MINIMAL.elevado, borderRadius: 2, overflow: 'hidden', marginTop: E.lg },
  progresoRelleno: { height: '100%', backgroundColor: MINIMAL.tinta },
  titulo: { ...T.titulo, marginTop: E.xxl },
  subtitulo: { ...T.cuerpo, color: MINIMAL.tenue, marginTop: E.sm },
});
