import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable } from 'react-native';
import { InstitutionalField } from '@/components/forms/InstitutionalField';
import { Card } from '@/app/design-system/components';
import { InstitutionalSectionHeader } from '@/app/design-system/components/InstitutionalSectionHeader';
import { compactarPatente, consultarPatente } from '@/services/vehiculoService';
import { VehiculoPatenteAcciones } from '@/components/chats/VehiculoPatenteAcciones';
import type { CotizacionPlantilla } from '@/services/cotizacionCanalService';
import {
  clasificarErrorPatente,
  mapearConsultaPatente,
  type VehiculoPatenteDatos,
} from '@/utils/consultaPatente';
import { COLORS, SPACING, TYPOGRAPHY } from '@/app/design-system/tokens';
import { institutionalInputStyles } from '@/app/design-system/styles/institutionalInputs';
import { withWebLineHeight } from '@/utils/webTypography';

const I = COLORS.institutional;
const SPEC_LABEL = withWebLineHeight(TYPOGRAPHY.styles.caption);
const SPEC_VALUE = withWebLineHeight(TYPOGRAPHY.styles.body);

export type VehiculoPatenteState = VehiculoPatenteDatos;

export const VEHICULO_PATENTE_VACIO: VehiculoPatenteState = {
  patente: '',
  marca: '',
  modelo: '',
  anio: '',
  color: '',
  vin: '',
  cilindraje: '',
  motor: '',
  tipoMotor: '',
  desdePatente: false,
};

function valorSpec(text: string): string {
  return text.trim() || 'N/A';
}

function VehiculoSpecItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.vehiculoGridItem}>
      <Text style={styles.vehiculoGridItemLabel}>{label}</Text>
      <Text style={styles.vehiculoGridItemValue} numberOfLines={2}>
        {valorSpec(value)}
      </Text>
    </View>
  );
}

type Props = {
  value: VehiculoPatenteState;
  onChange: (next: VehiculoPatenteState) => void;
  buscandoPatente: boolean;
  onBuscandoPatenteChange: (v: boolean) => void;
  patenteHint: string | null;
  onPatenteHintChange: (hint: string | null) => void;
  onCuotaError?: (mensaje: string) => void;
  /** compact = cotizar; grid = agendar (incluye color). */
  resumenVariant?: 'compact' | 'grid';
  stripNonAlphanumeric?: boolean;
  plantillasModelo?: CotizacionPlantilla[];
  onUsarPlantilla?: (plantilla: CotizacionPlantilla) => void;
  accionesDisabled?: boolean;
  /** Al tocar una patente detectada en el chat, consulta el registro. */
  lookupRequest?: { patente: string; nonce: number } | null;
};

export function VehiculoPatenteSection({
  value,
  onChange,
  buscandoPatente,
  onBuscandoPatenteChange,
  patenteHint,
  onPatenteHintChange,
  onCuotaError,
  resumenVariant = 'compact',
  stripNonAlphanumeric = false,
  plantillasModelo,
  onUsarPlantilla,
  accionesDisabled = false,
  lookupRequest = null,
}: Props) {
  const consultada = useRef(value.desdePatente ? compactarPatente(value.patente) : '');
  const enCurso = useRef('');
  const valueRef = useRef(value);
  valueRef.current = value;
  const [errorConsulta, setErrorConsulta] = useState(false);

  const consultar = useCallback(
    async (patenteRaw: string, opts?: { forzar?: boolean }) => {
      const patente = compactarPatente(patenteRaw);
      if (patente.length < 5) {
        onPatenteHintChange(null);
        setErrorConsulta(false);
        return;
      }
      if (enCurso.current === patente) return;
      if (!opts?.forzar && consultada.current === patente) return;

      enCurso.current = patente;
      consultada.current = patente;
      onBuscandoPatenteChange(true);
      onPatenteHintChange(null);
      setErrorConsulta(false);
      try {
        const data = await consultarPatente(patente);
        onChange(mapearConsultaPatente(data, patente));
        onPatenteHintChange('Datos del vehículo cargados desde la patente.');
      } catch (err) {
        const previo = valueRef.current;
        onChange({
          ...previo,
          patente,
          desdePatente: false,
        });
        const { esCuota, mensaje } = clasificarErrorPatente(err);
        setErrorConsulta(true);
        onPatenteHintChange(mensaje);
        if (esCuota) {
          onCuotaError?.(mensaje);
        }
      } finally {
        if (enCurso.current === patente) {
          enCurso.current = '';
        }
        onBuscandoPatenteChange(false);
      }
    },
    [onChange, onBuscandoPatenteChange, onPatenteHintChange, onCuotaError],
  );

  const handlePatenteChange = useCallback(
    (text: string) => {
      const nextPatente = stripNonAlphanumeric
        ? text.toUpperCase().replace(/[^A-Z0-9]/g, '')
        : text.toUpperCase();
      setErrorConsulta(false);
      if (value.desdePatente) {
        onChange({
          ...VEHICULO_PATENTE_VACIO,
          patente: nextPatente,
        });
        onPatenteHintChange(null);
      } else {
        onChange({ ...value, patente: nextPatente });
        onPatenteHintChange(null);
      }
      const compacta = compactarPatente(nextPatente);
      if (compacta.length < 5) {
        consultada.current = '';
      }
      if (compacta.length === 6 && compacta !== consultada.current) {
        void consultar(compacta);
      }
    },
    [consultar, value, onChange, onPatenteHintChange, stripNonAlphanumeric],
  );

  const handlePatenteBlur = useCallback(() => {
    const compacta = compactarPatente(value.patente);
    if (compacta.length >= 5 && compacta !== consultada.current) {
      void consultar(compacta);
    }
  }, [consultar, value.patente]);

  const handleReintentar = useCallback(() => {
    void consultar(value.patente, { forzar: true });
  }, [consultar, value.patente]);

  useEffect(() => {
    if (!lookupRequest?.nonce || !lookupRequest.patente) return;
    void consultar(lookupRequest.patente, { forzar: true });
  }, [lookupRequest?.nonce]);

  return (
    <>
      <InstitutionalField
        label="Patente"
        hint="Al completar la patente se consulta el registro y se cargan los datos del vehículo."
        value={value.patente}
        onChangeText={handlePatenteChange}
        placeholder="ABCD12"
        autoCapitalize="characters"
        inputStyle={institutionalInputStyles.inputSheet}
        onBlur={handlePatenteBlur}
        editable={!buscandoPatente}
      />
      {buscandoPatente ? (
        <View style={styles.patenteLoading}>
          <ActivityIndicator size="small" color={I.primary} />
          <Text style={styles.patenteHint}>Consultando patente…</Text>
        </View>
      ) : patenteHint ? (
        <View style={errorConsulta ? styles.patenteErrorBox : undefined}>
          <Text style={[styles.patenteHint, errorConsulta && styles.patenteErrorText]}>
            {patenteHint}
          </Text>
          {errorConsulta && compactarPatente(value.patente).length >= 5 ? (
            <Pressable
              onPress={handleReintentar}
              style={styles.reintentarBtn}
              accessibilityRole="button"
              accessibilityLabel="Reintentar consulta de patente"
              testID="vehiculo-patente-reintentar"
            >
              <Text style={styles.reintentarText}>Reintentar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <VehiculoPatenteAcciones
        patente={value.patente}
        marca={value.marca}
        modelo={value.modelo}
        plantillas={plantillasModelo}
        onUsarPlantilla={onUsarPlantilla}
        disabled={accionesDisabled || buscandoPatente}
      />

      {value.desdePatente ? (
        resumenVariant === 'grid' ? (
          <View style={styles.vehiculoResumen}>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Marca" value={value.marca} />
              <VehiculoSpecItem label="Modelo" value={value.modelo} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Año" value={value.anio} />
              <VehiculoSpecItem label="Color" value={value.color} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Cilindraje" value={value.cilindraje} />
              <VehiculoSpecItem label="Motor" value={value.motor} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Combustible" value={value.tipoMotor} />
              <VehiculoSpecItem label="VIN" value={value.vin} />
            </View>
          </View>
        ) : (
          <Card elevated padding="host" style={styles.vehiculoResumenCard}>
            <InstitutionalSectionHeader title="Vehículo identificado" />
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Marca" value={value.marca} />
              <VehiculoSpecItem label="Modelo" value={value.modelo} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Año" value={value.anio} />
              <VehiculoSpecItem label="Color" value={value.color} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Cilindraje" value={value.cilindraje} />
              <VehiculoSpecItem label="Motor" value={value.motor} />
            </View>
            <View style={styles.vehiculoGrid}>
              <VehiculoSpecItem label="Combustible" value={value.tipoMotor} />
              <VehiculoSpecItem label="VIN" value={value.vin} />
            </View>
          </Card>
        )
      ) : (
        <View style={styles.vehiculoManual}>
          <View style={styles.fieldRow}>
            <View style={styles.fieldHalf}>
              <InstitutionalField
                label="Marca *"
                value={value.marca}
                onChangeText={(marca) => onChange({ ...value, marca })}
                placeholder="Ej. Toyota"
                inputStyle={institutionalInputStyles.inputSheet}
              />
            </View>
            <View style={styles.fieldHalf}>
              <InstitutionalField
                label="Modelo *"
                value={value.modelo}
                onChangeText={(modelo) => onChange({ ...value, modelo })}
                placeholder="Ej. Corolla"
                inputStyle={institutionalInputStyles.inputSheet}
              />
            </View>
          </View>
          {resumenVariant === 'grid' ? (
            <View style={styles.fieldRow}>
              <View style={styles.fieldHalf}>
                <InstitutionalField
                  label="Año"
                  value={value.anio}
                  onChangeText={(text) =>
                    onChange({ ...value, anio: text.replace(/\D/g, '').slice(0, 4) })
                  }
                  placeholder="2020"
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </View>
              <View style={styles.fieldHalf} />
            </View>
          ) : null}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  patenteLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.xs,
  },
  patenteHint: {
    ...SPEC_LABEL,
    color: I.muted,
  },
  patenteErrorBox: {
    gap: SPACING.fixed.xs,
    alignItems: 'flex-start',
  },
  patenteErrorText: {
    color: I.ink,
  },
  reintentarBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.fixed.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: I.hairline,
    backgroundColor: I.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reintentarText: {
    ...SPEC_LABEL,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
    color: I.ink,
  },
  vehiculoResumen: {
    gap: SPACING.sm,
  },
  vehiculoResumenCard: {
    gap: SPACING.sm,
  },
  vehiculoManual: {
    gap: SPACING.sm,
  },
  fieldRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    alignItems: 'flex-start',
  },
  fieldHalf: {
    flexGrow: 1,
    flexBasis: 220,
    minWidth: 220,
  },
  vehiculoGrid: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  vehiculoGridItem: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  vehiculoGridItemLabel: {
    ...SPEC_LABEL,
    color: I.muted,
  },
  vehiculoGridItemValue: {
    ...SPEC_VALUE,
    color: I.ink,
  },
});

export default VehiculoPatenteSection;
