import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import liquidacionProveedorService, {
  type LiquidacionProveedor,
  type LiquidacionResumen,
} from '@/services/liquidacionProveedorService';
import {
  HostMetricRow,
  HostPaperSection,
  HostSectionKicker,
  hostScreenStyles,
} from '@/app/design-system/components';
import { COLORS, SPACING } from '@/app/design-system/tokens';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { etiquetaLiquidacionesPendientes } from '@/utils/copyPresentacion';

const I = COLORS.institutional;

export function FinanzasLiquidacionSection() {
  const [loading, setLoading] = useState(true);
  const [resumen, setResumen] = useState<LiquidacionResumen | null>(null);
  const [items, setItems] = useState<LiquidacionProveedor[]>([]);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [resumenData, listado] = await Promise.all([
        liquidacionProveedorService.resumen(),
        liquidacionProveedorService.listar(),
      ]);
      setResumen(resumenData);
      setItems(listado.slice(0, 5));
    } catch {
      setResumen(null);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={I.primary} />
      </View>
    );
  }

  if (!resumen) return null;

  const pendientesLabel = etiquetaLiquidacionesPendientes(resumen.cantidad_pendiente);

  return (
    <View style={[hostScreenStyles.stretch, styles.section]}>
      <HostSectionKicker label="Liquidaciones Mercado Pago" />
      <HostPaperSection>
        <HostMetricRow
          label="Por cobrar"
          value={formatearMontoCLP(resumen.saldo_pendiente_clp)}
        />
        <HostMetricRow
          label="Ya transferido"
          value={formatearMontoCLP(resumen.total_liquidado_clp)}
        />
        <HostMetricRow label="Pendientes" value={pendientesLabel} last />
      </HostPaperSection>

      {items.length > 0 ? (
        <>
          <HostSectionKicker label="Movimientos recientes" />
          <HostPaperSection>
            {items.map((item, index) => (
              <HostMetricRow
                key={item.id}
                label={item.estado_display}
                value={formatearMontoCLP(item.monto_neto_proveedor)}
                meta={
                  Number(item.comision_plataforma) > 0
                    ? `Cliente ${formatearMontoCLP(item.monto_cobrado_cliente)} · Comisión ${formatearMontoCLP(item.comision_plataforma)}`
                    : `Cliente ${formatearMontoCLP(item.monto_cobrado_cliente)}`
                }
                last={index === items.length - 1}
              />
            ))}
          </HostPaperSection>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    alignSelf: 'stretch',
    width: '100%',
    marginBottom: SPACING.md,
  },
  loading: {
    paddingVertical: SPACING.fixed.lg,
    alignItems: 'center',
    alignSelf: 'stretch',
  },
});

export default FinanzasLiquidacionSection;
