import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check } from 'lucide-react-native';
import LegalFooterLinks from '@/components/legal/LegalFooterLinks';
import { MINIMAL, MINIMAL_ESPACIO as E, MINIMAL_ESTADO, MINIMAL_FUENTE as F, MINIMAL_MEDIDA as M, MINIMAL_RADIO as R } from './tokens';

export default function ConsentimientoMinimal({
  checked,
  onToggle,
  error,
  accion = 'continuar',
}: {
  checked: boolean;
  onToggle: () => void;
  error?: string;
  accion?: 'continuar' | 'ingresar' | 'registrarte';
}) {
  return (
    <View style={s.contenedor}>
      <View style={s.fila}>
        <Pressable
          testID="legal-consent-checkbox"
          onPress={onToggle}
          accessibilityRole="checkbox"
          accessibilityLabel="Acepto los términos de uso y la política de privacidad"
          accessibilityHint={!checked ? 'Acepta los términos para ' + accion : undefined}
          accessibilityState={{ checked }}
          style={s.toque}
        >
          <View style={[s.casilla, checked && s.marcada, !checked && error ? s.error : null]}>
            {checked ? <Check size={14} color={MINIMAL.sobreBlanco} strokeWidth={2.4} /> : null}
          </View>
        </Pressable>
        <View style={s.textoCaja} testID="legal-consent-hint">
          <LegalFooterLinks
            variant="consent"
            mostrarMotivo={!checked}
            textStyle={[s.texto, !checked && error ? { color: MINIMAL_ESTADO.rechazada.texto } : null]}
            linkStyle={s.enlace}
          />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  contenedor: { marginVertical: E.sm },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: M.controlMinimo },
  toque: { width: M.controlMinimo, height: M.controlMinimo, alignItems: 'flex-start', justifyContent: 'center', marginRight: -E.md },
  casilla: { width: 20, height: 20, borderRadius: R.placa - 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.32)', alignItems: 'center', justifyContent: 'center' },
  marcada: { backgroundColor: MINIMAL.blanco, borderColor: MINIMAL.blanco },
  error: { borderColor: MINIMAL_ESTADO.rechazada.texto },
  textoCaja: { flex: 1, minWidth: 0 },
  texto: { color: MINIMAL.secundario, fontSize: 14, lineHeight: 20, fontFamily: F.regular },
  enlace: { color: MINIMAL.tinta, fontSize: 14, lineHeight: 20, fontFamily: F.medio, fontWeight: 'normal', textDecorationLine: 'underline' },
});
