import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Check, CheckCircle2, Store, Tag } from 'lucide-react-native';
import { BottomSheet } from '@/app/design-system/components/BottomSheet';
import { TallerPildora } from '@/components/taller/TallerPildora';
import { InstitutionalTag } from '@/app/design-system/components/InstitutionalTag';
import { InstitutionalText } from '@/app/design-system/components/InstitutionalText';
import { BORDERS, COLORS, SPACING, SURFACE } from '@/app/design-system/tokens';
import type { CotizacionCanal, RepuestoCotizacion } from '@/services/cotizacionCanalService';
import type { ProveedorRepuestos } from '@/services/proveedorRepuestosService';
import {
  COPY_PRECIO_TALLER as PRECIO,
  calidadLabel,
  fuentesDe,
  montosFichaYTecho,
  nombreFuente,
  opcionesFamilia,
  pendientesPrecioCotizacion,
} from '@/components/cotizacion/repuestoCerteza';
import { formatearMontoCLP } from '@/utils/formatearMontoCLP';
import { cobraAlCliente } from '@/utils/decisionCotizador';
import { haptics } from '@/utils/haptics';

const I = COLORS.institutional;

type Props = {
  visible: boolean;
  onClose: () => void;
  cotizacion: CotizacionCanal;
  proveedores?: ProveedorRepuestos[];
  onAsumir: (ids: string[], modo?: 'techo' | 'ficha') => void;
  onConfirmarManual?: (repuestoId: string, precioClp: number) => void;
  onEspecificacion: (repuestoId: string, spec: string) => void;
  onAbrirDetalle: (rep: RepuestoCotizacion) => void;
  onListoParaEnviar?: () => void;
  loading?: boolean;
};

function parseMontoManual(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function ConfirmarPreciosSheet({
  visible,
  onClose,
  cotizacion,
  onAsumir,
  onConfirmarManual,
  onEspecificacion,
  onAbrirDetalle,
  onListoParaEnviar,
  loading,
}: Props) {
  const [montosManuales, setMontosManuales] = useState<Record<string, string>>({});

  const pendientes = useMemo(
    () => pendientesPrecioCotizacion(cotizacion),
    [cotizacion],
  );

  const idsConFicha = useMemo(
    () =>
      pendientes
        .filter((r) => Boolean(r.id) && montosFichaYTecho(r).ficha > 0)
        .map((r) => String(r.id)),
    [pendientes],
  );

  const idsConMargen = useMemo(
    () =>
      pendientes
        .filter((r) => Boolean(r.id) && montosFichaYTecho(r).techo > 0)
        .map((r) => String(r.id)),
    [pendientes],
  );

  const actualizarMonto = useCallback((key: string, value: string) => {
    const clean = value.replace(/[^0-9]/g, '');
    setMontosManuales((prev) => ({ ...prev, [key]: clean }));
  }, []);

  const confirmarManual = useCallback(
    (rep: RepuestoCotizacion, key: string) => {
      const monto = parseMontoManual(montosManuales[key] || '');
      if (monto <= 0) return;
      haptics.exito();
      if (rep.id && onConfirmarManual) {
        onConfirmarManual(String(rep.id), monto);
      } else {
        onAbrirDetalle(rep);
      }
    },
    [montosManuales, onAbrirDetalle, onConfirmarManual],
  );

  const totalCobrables = (cotizacion.repuestos ?? []).filter(cobraAlCliente).length;

  return (
    <BottomSheet visible={visible} onClose={onClose} stickyFooter>
      <View style={styles.header}>
        <InstitutionalText role="h3">Confirmar precios</InstitutionalText>
        <InstitutionalText role="caption" color="muted">
          {pendientes.length > 0
            ? `${pendientes.length === 1 ? '1 repuesto' : `${pendientes.length} repuestos`} sin precio fijado${totalCobrables > 0 ? ` de ${totalCobrables}` : ''}. ${PRECIO.confirmarHint}`
            : 'Todos los repuestos cobrables ya tienen precio fijado.'}
        </InstitutionalText>
      </View>

      {pendientes.length === 0 ? (
        <View style={styles.emptyState} testID="confirmar-precios-listo">
          <View style={styles.emptyIcon}>
            <CheckCircle2 size={28} color={I.semanticUp} />
          </View>
          <InstitutionalText role="bodyBold">
            Precios listos para enviar
          </InstitutionalText>
          <InstitutionalText role="caption" color="muted" style={styles.emptyDesc}>
            No quedan repuestos cobrables pendientes. Puedes avanzar directamente a enviar la cotización.
          </InstitutionalText>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {pendientes.map((rep, idx) => {
            const key = String(rep.id || `pend-${idx}-${rep.nombre}`);
            const ops = opcionesFamilia(rep);
            const fuentes = fuentesDe(rep);
            const { ficha, techo } = montosFichaYTecho(rep);
            const hayBanda = ficha > 0 && techo > 0 && ficha !== techo;
            const rawManual = montosManuales[key] ?? (ficha > 0 ? String(ficha) : '');
            const montoManual = parseMontoManual(rawManual);
            const sinTienda = ficha <= 0 && techo <= 0;

            return (
              <View
                key={key}
                style={styles.row}
                testID={`confirmar-linea-${key}`}
              >
                <Pressable
                  onPress={() => {
                    haptics.ligero();
                    onAbrirDetalle(rep);
                  }}
                  style={styles.rowHead}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar detalle de ${rep.nombre}`}
                >
                  <View style={styles.rowTitleWrap}>
                    <InstitutionalText role="bodyBold" numberOfLines={2}>
                      {rep.nombre}
                    </InstitutionalText>
                    {rep.especificacion ? (
                      <InstitutionalText role="caption" color="muted">
                        {rep.especificacion}
                      </InstitutionalText>
                    ) : null}
                  </View>
                  {rep.seleccion_cliente && calidadLabel(rep) ? (
                    <InstitutionalTag
                      label={`Cliente · ${calidadLabel(rep)}`}
                      variant="success"
                      size="sm"
                      uppercase={false}
                    />
                  ) : calidadLabel(rep) ? (
                    <InstitutionalTag
                      label={calidadLabel(rep)}
                      variant="neutral"
                      size="sm"
                      uppercase={false}
                    />
                  ) : null}
                </Pressable>

                <InstitutionalText role="caption" color="muted">
                  {sinTienda
                    ? (rep.especificacion_pendiente
                      ? 'Falta el tipo · o escribe tu monto manual abajo'
                      : 'Sin precio de tienda · escribe tu monto manual abajo')
                    : [
                        hayBanda
                          ? `${PRECIO.deLaTienda} ${formatearMontoCLP(ficha)} · ${PRECIO.conMargen.toLowerCase()} ${formatearMontoCLP(techo)}`
                          : `Referencia ${formatearMontoCLP(ficha)}`,
                        fuentes.length ? nombreFuente(fuentes[0]) : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </InstitutionalText>

                {ops.length && !rep.especificacion ? (
                  <View style={styles.chips}>
                    {ops.map((op) => (
                      <Pressable
                        key={op}
                        style={styles.chip}
                        onPress={() => {
                          haptics.seleccion();
                          if (rep.id) onEspecificacion(String(rep.id), op);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Elegir ${op}`}
                      >
                        <InstitutionalText role="captionBold">{op}</InstitutionalText>
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {ficha > 0 && rep.id ? (
                  <View style={styles.quickRow}>
                    <Pressable
                      style={[styles.quickBtn, styles.quickBtnSoft]}
                      disabled={loading}
                      onPress={() => {
                        haptics.exito();
                        onAsumir([String(rep.id)], 'ficha');
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Usar precio de tienda ${formatearMontoCLP(ficha)} para ${rep.nombre}`}
                    >
                      <Store size={15} color={I.ink} />
                      <InstitutionalText role="captionBold">
                        {hayBanda
                          ? `Tienda ${formatearMontoCLP(ficha)}`
                          : `Usar ${formatearMontoCLP(ficha)}`}
                      </InstitutionalText>
                    </Pressable>
                    {hayBanda ? (
                      <Pressable
                        style={[styles.quickBtn, styles.quickBtnBrandSoft]}
                        disabled={loading}
                        onPress={() => {
                          haptics.exito();
                          onAsumir([String(rep.id)], 'techo');
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Usar precio con margen ${formatearMontoCLP(techo)} para ${rep.nombre}`}
                      >
                        <Tag size={15} color={I.primary} />
                        <InstitutionalText role="captionBold" color="primary">
                          {`Con margen ${formatearMontoCLP(techo)}`}
                        </InstitutionalText>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.manualRow}>
                  <View style={styles.inputWrap}>
                    <InstitutionalText role="bodyBold" color="muted" style={styles.peso}>
                      $
                    </InstitutionalText>
                    <TextInput
                      value={rawManual}
                      onChangeText={(txt) => actualizarMonto(key, txt)}
                      placeholder="Precio manual"
                      placeholderTextColor={I.muted}
                      keyboardType="numeric"
                      returnKeyType="done"
                      onSubmitEditing={() => confirmarManual(rep, key)}
                      style={styles.manualInput}
                      testID={`input-precio-manual-${key}`}
                      accessibilityLabel={`Precio manual para ${rep.nombre}`}
                    />
                  </View>
                  <Pressable
                    onPress={() => confirmarManual(rep, key)}
                    disabled={loading || montoManual <= 0}
                    style={[
                      styles.fijarBtn,
                      (loading || montoManual <= 0) && styles.fijarBtnDisabled,
                    ]}
                    testID={`btn-fijar-manual-${key}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Fijar precio manual para ${rep.nombre}`}
                  >
                    <Check size={16} color={I.onPrimary} />
                    <InstitutionalText role="captionBold" color="onPrimary">
                      Fijar
                    </InstitutionalText>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}

      <View style={styles.footer}>
        {pendientes.length === 0 ? (
          <TallerPildora
            label="Listo para enviar"
            tono="coral"
            forma="hoja"
            onPress={() => {
              haptics.exito();
              onClose();
              onListoParaEnviar?.();
            }}
          />
        ) : idsConFicha.length > 0 || idsConMargen.length > 0 ? (
          <>
            {idsConFicha.length > 0 ? (
              <TallerPildora
                label={
                  idsConFicha.length === pendientes.length
                    ? PRECIO.usarTiendaTodas
                    : `Usar tienda en ${idsConFicha.length} de ${pendientes.length}`
                }
                tono="suave"
                forma="hoja"
                onPress={() => {
                  haptics.exito();
                  onAsumir(idsConFicha, 'ficha');
                }}
                loading={loading}
                disabled={loading}
              />
            ) : null}
            {idsConMargen.length > 0 ? (
              <TallerPildora
                label={
                  idsConMargen.length === pendientes.length
                    ? PRECIO.usarMargenTodas
                    : `Usar margen en ${idsConMargen.length} de ${pendientes.length}`
                }
                tono="coral"
                forma="hoja"
                onPress={() => {
                  haptics.exito();
                  onAsumir(idsConMargen, 'techo');
                }}
                loading={loading}
                disabled={loading}
              />
            ) : null}
            {idsConFicha.length < pendientes.length ? (
              <InstitutionalText role="caption" color="muted" style={styles.footerNote}>
                Los repuestos sin precio de tienda se fijan escribiendo tu monto manual arriba.
              </InstitutionalText>
            ) : null}
          </>
        ) : (
          <InstitutionalText role="caption" color="muted" style={styles.footerNote}>
            Ningún repuesto pendiente tiene precio de tienda. Escribe el monto manual en cada línea y toca «Fijar».
          </InstitutionalText>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 4,
    marginBottom: SPACING.fixed.xs,
  },
  scroll: {
    marginTop: SPACING.fixed.sm,
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  list: {
    gap: SPACING.fixed.sm,
    paddingBottom: SPACING.fixed.md,
  },
  row: {
    backgroundColor: SURFACE.canvas,
    borderRadius: BORDERS.radius.lg,
    borderWidth: 1,
    borderColor: SURFACE.border,
    padding: SPACING.fixed.md,
    gap: SPACING.fixed.sm,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.fixed.sm,
    minHeight: 44,
  },
  rowTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.fixed.xs,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: SPACING.fixed.md,
    borderRadius: BORDERS.radius.full,
    backgroundColor: SURFACE.paper,
    borderWidth: 1,
    borderColor: SURFACE.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.fixed.xs,
  },
  quickBtn: {
    flex: 1,
    minWidth: 130,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: SPACING.fixed.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickBtnSoft: {
    backgroundColor: SURFACE.paper,
    borderWidth: 1,
    borderColor: SURFACE.border,
  },
  quickBtnBrandSoft: {
    backgroundColor: SURFACE.brandSoft,
    borderWidth: 1,
    borderColor: '#FAD1E3',
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.xs,
  },
  inputWrap: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: SURFACE.paper,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: SURFACE.border,
    paddingHorizontal: SPACING.fixed.sm,
    gap: 4,
  },
  peso: {
    fontSize: 16,
  },
  manualInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 16,
    color: I.ink,
    paddingVertical: 8,
  },
  fijarBtn: {
    minHeight: 44,
    minWidth: 88,
    paddingHorizontal: SPACING.fixed.md,
    borderRadius: 12,
    backgroundColor: I.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  fijarBtnDisabled: {
    backgroundColor: '#D1D5DB',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.fixed.xl,
    gap: SPACING.fixed.xs,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyDesc: {
    textAlign: 'center',
    maxWidth: 300,
  },
  footer: {
    gap: SPACING.fixed.xs,
    marginTop: SPACING.fixed.md,
    paddingTop: SPACING.fixed.sm,
    borderTopWidth: 1,
    borderTopColor: SURFACE.hairline,
  },
  footerNote: {
    textAlign: 'center',
    paddingVertical: 4,
  },
});

export default ConfirmarPreciosSheet;
