import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Camera, Mic } from 'lucide-react-native';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { BotonEnCurso } from './BotonEnCurso';

export type TipoPermiso = 'camara' | 'microfono';

const TEXTOS: Record<TipoPermiso, { titulo: string; pedir: string; negado: string; alternativa: string }> = {
  camara: {
    titulo: 'Necesitamos la cámara',
    pedir: 'La usamos solo para tomar las fotos de este trabajo.',
    negado: 'La cámara está bloqueada para esta app. Puedes activarla en Ajustes o seguir sin fotos.',
    alternativa: 'Seguir sin fotos',
  },
  microfono: {
    titulo: 'Necesitamos el micrófono',
    pedir: 'Lo usamos solo mientras grabas la nota de voz.',
    negado: 'El micrófono está bloqueado para esta app. Puedes activarlo en Ajustes o escribir la nota.',
    alternativa: 'Escribir en su lugar',
  },
};

/** Permiso pedido en contexto. Si fue negado, ofrece Ajustes y una alternativa escrita o sin foto. */
export function PermisoEnContexto({
  tipo, negado = false, onPermitir, onAlternativa, alternativa, testID,
}: {
  tipo: TipoPermiso;
  negado?: boolean;
  onPermitir: () => void;
  onAlternativa: () => void;
  alternativa?: string;
  testID?: string;
}) {
  const t = TEXTOS[tipo];
  const Icono = tipo === 'camara' ? Camera : Mic;
  return (
    <View style={s.caja} testID={testID ?? 'permiso-' + tipo} accessibilityLiveRegion="polite">
      <View style={s.icono}><Icono size={24} color={MINIMAL.tintaSuave} strokeWidth={1.7} /></View>
      <TextoMinimal peso="semi" size={18} style={s.centro} accessibilityRole="header">{t.titulo}</TextoMinimal>
      <TextoMinimal size={15} color={MINIMAL.apagado} style={[s.centro, { marginTop: 6 }]}>{negado ? t.negado : t.pedir}</TextoMinimal>
      {negado ? (
        <BotonEnCurso titulo="Abrir Ajustes" onPress={() => { void Linking.openSettings?.(); }} style={s.boton} testID="permiso-ajustes" />
      ) : (
        <BotonEnCurso titulo="Permitir" onPress={onPermitir} style={s.boton} testID="permiso-permitir" />
      )}
      <Pressable onPress={onAlternativa} style={s.alt} accessibilityRole="button" accessibilityLabel={alternativa ?? t.alternativa} testID="permiso-alternativa">
        <TextoMinimal peso="medio" size={15} color={MINIMAL.tintaSuave}>{alternativa ?? t.alternativa}</TextoMinimal>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  caja: { alignItems: 'center', padding: 20, borderRadius: 22, backgroundColor: MINIMAL.tarjeta, borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde },
  icono: { width: 52, height: 52, borderRadius: 26, backgroundColor: MINIMAL.elevado, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  centro: { textAlign: 'center' },
  boton: { alignSelf: 'stretch', marginTop: 16 },
  alt: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginTop: 4 },
});
