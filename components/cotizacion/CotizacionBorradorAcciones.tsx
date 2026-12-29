import React from 'react';
import { StyleSheet, View } from 'react-native';
import { InstitutionalText } from '@/app/design-system/components/InstitutionalText';
import { SPACING } from '@/app/design-system/tokens';
import { TallerPildora } from '@/components/taller/TallerPildora';
import { haptics } from '@/utils/haptics';

type Props = {
  pendientesPrecio: number;
  puedeEnviarFirme: boolean;
  confirmDisabled?: boolean;
  sendDisabled?: boolean;
  loading?: boolean;
  enviarFirmeLabel?: string;
  onConfirmarPrecios: () => void;
  onEnviarFirme: () => void;
};

/**
 * Pie del borrador: un solo botón primario magenta (#FD2B7B).
 * Confirmar precios abre la hoja inferior arrastrable (no envía).
 * Enviar cotización manda el documento firme con precio cerrado.
 */
export function CotizacionBorradorAcciones({
  pendientesPrecio,
  puedeEnviarFirme,
  confirmDisabled = false,
  sendDisabled = false,
  loading = false,
  enviarFirmeLabel = 'Enviar cotización',
  onConfirmarPrecios,
  onEnviarFirme,
}: Props) {
  if (puedeEnviarFirme) {
    return (
      <TallerPildora
        label={enviarFirmeLabel}
        tono="coral"
        forma="hoja"
        onPress={() => {
          haptics.medio();
          onEnviarFirme();
        }}
        disabled={sendDisabled}
        loading={loading}
        style={styles.full}
      />
    );
  }

  return (
    <View style={styles.wrap}>
      {pendientesPrecio > 0 ? (
        <View style={styles.notaWrap}>
          <View style={styles.warnDot} />
          <InstitutionalText role="captionBold" color="ink" style={styles.nota} numberOfLines={2}>
            {pendientesPrecio === 1 ? '1 precio sin fijar' : `${pendientesPrecio} precios sin fijar`}
          </InstitutionalText>
        </View>
      ) : (
        <View style={styles.notaWrap} />
      )}
      <TallerPildora
        label="Confirmar precios"
        tono="coral"
        forma="hoja"
        onPress={() => {
          haptics.ligero();
          onConfirmarPrecios();
        }}
        disabled={confirmDisabled}
        style={styles.cta}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.fixed.md,
  },
  notaWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warnDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e6a817',
    flexShrink: 0,
  },
  nota: {
    flex: 1,
    minWidth: 0,
  },
  cta: {
    flexShrink: 0,
  },
  full: {
    alignSelf: 'stretch',
  },
});

export default CotizacionBorradorAcciones;
