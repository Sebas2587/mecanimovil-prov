import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { InstitutionalText } from '@/design-system/components/InstitutionalText';
import { COLORS, SURFACE } from '@/app/design-system/tokens';
import type { EstadoCotizacionVista } from '@/utils/cotizacionPresentacion';

const I = COLORS.institutional;

const ESTADO_COLOR: Record<EstadoCotizacionVista | 'vista', string> = {
  borrador: '#7A5B00',
  enviada: '#4B5563',
  vista: '#C4155F',
  aceptada: '#0d9f6e',
  agendada: '#1F1F23',
  entregada: '#0d9f6e',
  rechazada: '#d93049',
};

type Props = {
  estado: EstadoCotizacionVista;
  label: string;
  suave?: boolean;
};

function CotizacionEstadoBadgeInner({ estado, label, suave = false }: Props) {
  const color = label === 'Vista' ? ESTADO_COLOR.vista : ESTADO_COLOR[estado];
  return (
    <View style={[styles.badge, suave && styles.suave]}>
      <View style={[styles.punto, { backgroundColor: color }]} />
      <InstitutionalText role="captionBold" style={{ color }}>
        {label}
      </InstitutionalText>
    </View>
  );
}

export const CotizacionEstadoBadge = memo(CotizacionEstadoBadgeInner);

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: 'transparent',
    paddingVertical: 2,
  },
  suave: {
    backgroundColor: SURFACE.canvas,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  punto: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
