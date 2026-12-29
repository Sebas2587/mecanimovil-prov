import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, RotateCw } from 'lucide-react-native';
import {
  BotonIconoMinimal,
  EstadoPildora,
  FuenteMinimalContext,
  TextoMinimal,
} from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { compactarPatente, consultarPatente } from '@/services/vehiculoService';
import type { VehiculoPatenteState } from '@/components/chats/VehiculoPatenteSection';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import {
  camposFichaVehiculo,
  clasificarErrorPatente,
  formatearPatenteIngreso,
  mapearConsultaPatente,
} from '@/utils/consultaPatente';
import { haptics } from '@/utils/haptics';

type SubPaso = 'ingreso' | 'ficha' | 'manual';

type Props = {
  value: VehiculoPatenteState;
  onChange: (next: VehiculoPatenteState) => void;
  onCerrar: () => void;
  onContinuar: () => void;
  onCuotaError?: (mensaje: string) => void;
};

export function PatentePasoMinimal({
  value,
  onChange,
  onCerrar,
  onContinuar,
  onCuotaError,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const interCargada = useFuenteMinimal();
  const estrecha = width < 360;
  const ancha = width >= 768;

  const [subPaso, setSubPaso] = useState<SubPaso>(() => (value.desdePatente ? 'ficha' : 'ingreso'));
  const [textoPatente, setTextoPatente] = useState(() => formatearPatenteIngreso(value.patente));
  const [enfocado, setEnfocado] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const ultimaConsultadaRef = useRef<string>(value.desdePatente ? compactarPatente(value.patente) : '');
  const enCursoRef = useRef<string>('');
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    if (value.desdePatente && subPaso === 'ingreso' && !buscando) {
      setTextoPatente(formatearPatenteIngreso(value.patente));
    }
  }, [value.desdePatente, value.patente, subPaso, buscando]);

  const ejecutarConsulta = useCallback(
    async (raw: string, opts?: { forzar?: boolean }) => {
      const compacta = compactarPatente(raw);
      if (compacta.length < 5) return;
      if (enCursoRef.current === compacta) return;
      if (!opts?.forzar && ultimaConsultadaRef.current === compacta) return;

      enCursoRef.current = compacta;
      ultimaConsultadaRef.current = compacta;
      setBuscando(true);
      setErrorMsg(null);
      try {
        const data = await consultarPatente(compacta);
        const mapeado = mapearConsultaPatente(data, compacta);
        onChange(mapeado);
        setTextoPatente(formatearPatenteIngreso(mapeado.patente));
        setSubPaso('ficha');
        haptics.exito();
      } catch (err) {
        const { esCuota, mensaje } = clasificarErrorPatente(err);
        onChange({
          ...valueRef.current,
          patente: compacta,
          desdePatente: false,
        });
        setErrorMsg(mensaje);
        if (esCuota) {
          onCuotaError?.(mensaje);
        }
      } finally {
        if (enCursoRef.current === compacta) {
          enCursoRef.current = '';
        }
        setBuscando(false);
      }
    },
    [onChange, onCuotaError],
  );

  const handlePatenteChange = useCallback(
    (text: string) => {
      const formateada = formatearPatenteIngreso(text);
      const compacta = compactarPatente(formateada);
      setTextoPatente(formateada);
      setErrorMsg(null);

      if (compacta.length < 5) {
        ultimaConsultadaRef.current = '';
      }

      if (valueRef.current.desdePatente) {
        onChange({ ...VEHICULO_PATENTE_VACIO, patente: compacta });
      } else {
        onChange({ ...valueRef.current, patente: compacta });
      }

      if (compacta.length === 6 && compacta !== ultimaConsultadaRef.current) {
        void ejecutarConsulta(compacta);
      }
    },
    [ejecutarConsulta, onChange],
  );

  const compactaActual = compactarPatente(textoPatente);
  const puedeBuscar = compactaActual.length >= 5 && !buscando;

  const handleBuscarPress = useCallback(() => {
    if (!puedeBuscar) return;
    haptics.ligero();
    void ejecutarConsulta(compactaActual, { forzar: true });
  }, [puedeBuscar, ejecutarConsulta, compactaActual]);

  const handleVolver = useCallback(() => {
    haptics.seleccion();
    if (subPaso === 'ficha' || subPaso === 'manual') {
      setSubPaso('ingreso');
      return;
    }
    onCerrar();
  }, [subPaso, onCerrar]);

  const handleSinPatente = useCallback(() => {
    haptics.seleccion();
    onChange({ ...VEHICULO_PATENTE_VACIO });
    onContinuar();
  }, [onChange, onContinuar]);

  const handleCompletarManual = useCallback(() => {
    haptics.seleccion();
    setErrorMsg(null);
    setSubPaso('manual');
  }, []);

  const handleContinuarConfirmado = useCallback(() => {
    haptics.medio();
    onContinuar();
  }, [onContinuar]);

  const campos = useMemo(() => camposFichaVehiculo(value), [value]);
  const filasFicha = useMemo(() => {
    const out: [typeof campos[number], typeof campos[number] | null][] = [];
    for (let i = 0; i < campos.length; i += 2) {
      out.push([campos[i], campos[i + 1] ?? null]);
    }
    return out;
  }, [campos]);

  const puedeContinuarManual = Boolean(value.marca.trim() && value.modelo.trim());

  return (
    <FuenteMinimalContext.Provider value={interCargada}>
      <View
        style={[
          styles.screen,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
        testID="patente-paso-minimal"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <View style={[styles.columna, ancha && styles.columnaAncha]}>
            {/* Barra superior: volver + indicador de pasos */}
            <View style={styles.topBar}>
              <BotonIconoMinimal
                onPress={handleVolver}
                label={subPaso === 'ingreso' ? 'Cerrar' : 'Volver'}
                testID="patente-minimal-volver"
              >
                <ChevronLeft size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
              </BotonIconoMinimal>

              <View style={styles.steps} accessibilityLabel="Paso 1 de 3">
                <View style={[styles.stepBar, styles.stepBarOn]} />
                <View style={styles.stepBar} />
                <View style={styles.stepBar} />
                <TextoMinimal size={13} color={MINIMAL.apagado} style={styles.stepTexto}>
                  Paso 1 de 3
                </TextoMinimal>
              </View>

              <View style={styles.topSpacer} />
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {subPaso === 'ingreso' ? (
                <>
                  <TextoMinimal
                    peso="semi"
                    size={estrecha ? 30 : 34}
                    style={styles.h1}
                    accessibilityRole="header"
                  >
                    Ingresa la patente
                  </TextoMinimal>
                  <TextoMinimal size={16} color={MINIMAL.tenue} style={styles.sub}>
                    Escribe las letras y los números del auto.
                  </TextoMinimal>

                  <TextoMinimal peso="medio" size={15} color={MINIMAL.secundario} style={styles.fieldLabel}>
                    Patente
                  </TextoMinimal>

                  <View
                    style={[
                      styles.manualBox,
                      estrecha && styles.manualBoxEstrecha,
                      enfocado && styles.manualBoxEnfocado,
                      errorMsg && styles.manualBoxError,
                    ]}
                  >
                    <TextInput
                      value={textoPatente}
                      onChangeText={handlePatenteChange}
                      onFocus={() => setEnfocado(true)}
                      onBlur={() => setEnfocado(false)}
                      onSubmitEditing={handleBuscarPress}
                      placeholder="ABCD 12"
                      placeholderTextColor="#3A3A40"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={7}
                      editable={!buscando}
                      returnKeyType="search"
                      accessibilityLabel="Patente"
                      testID="patente-minimal-input"
                      style={[
                        styles.plateInput,
                        estrecha && styles.plateInputEstrecha,
                        interCargada ? styles.plateInputInter : null,
                      ]}
                    />
                  </View>

                  <TextoMinimal size={14} color={MINIMAL.tenue} style={styles.manualHint}>
                    Mayúsculas y separación automáticas
                  </TextoMinimal>

                  {buscando ? (
                    <View style={styles.estadoCarga} testID="patente-minimal-cargando">
                      <ActivityIndicator size="small" color={MINIMAL.tinta} />
                      <TextoMinimal size={15} color={MINIMAL.secundario}>
                        Consultando patente…
                      </TextoMinimal>
                    </View>
                  ) : null}

                  {errorMsg && !buscando ? (
                    <View style={styles.errorCard} testID="patente-minimal-error">
                      <EstadoPildora etiqueta="No encontrada" tono="rechazada" />
                      <TextoMinimal size={14} color={MINIMAL.secundario} style={styles.errorTexto}>
                        {errorMsg}
                      </TextoMinimal>
                      <View style={styles.errorAcciones}>
                        <Pressable
                          onPress={handleBuscarPress}
                          style={styles.errorBtnSec}
                          accessibilityRole="button"
                          accessibilityLabel="Reintentar"
                          testID="patente-minimal-reintentar"
                        >
                          <RotateCw size={15} color={MINIMAL.tinta} strokeWidth={1.8} />
                          <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>
                            Reintentar
                          </TextoMinimal>
                        </Pressable>
                        <Pressable
                          onPress={handleCompletarManual}
                          style={styles.errorBtnSec}
                          accessibilityRole="button"
                          accessibilityLabel="Completar a mano"
                          testID="patente-minimal-manual"
                        >
                          <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>
                            Completar a mano
                          </TextoMinimal>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </>
              ) : subPaso === 'ficha' ? (
                <>
                  <TextoMinimal
                    peso="semi"
                    size={estrecha ? 30 : 34}
                    style={styles.h1}
                    accessibilityRole="header"
                  >
                    Confirma el auto
                  </TextoMinimal>
                  <TextoMinimal size={16} color={MINIMAL.tenue} style={styles.sub}>
                    Revisa que los datos sean correctos.
                  </TextoMinimal>

                  <View style={styles.vcard} testID="patente-minimal-ficha">
                    <View style={styles.vtop}>
                      <TextoMinimal peso="semi" size={estrecha ? 22 : 25} style={styles.vplate}>
                        {formatearPatenteIngreso(value.patente)}
                      </TextoMinimal>
                      <EstadoPildora etiqueta="Identificado" tono="ok" />
                    </View>

                    {filasFicha.length > 0 ? (
                      <View style={styles.grid}>
                        {filasFicha.map(([izq, der]) => (
                          <View key={izq.key} style={styles.gridRow}>
                            <View style={styles.spec}>
                              <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.specLabel}>
                                {izq.label}
                              </TextoMinimal>
                              <TextoMinimal
                                peso="semi"
                                size={estrecha ? 18 : 20}
                                style={styles.specValue}
                                numberOfLines={2}
                              >
                                {izq.value}
                              </TextoMinimal>
                            </View>
                            {der ? (
                              <View style={[styles.spec, styles.specDer]}>
                                <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.specLabel}>
                                  {der.label}
                                </TextoMinimal>
                                <TextoMinimal
                                  peso="semi"
                                  size={estrecha ? 18 : 20}
                                  style={styles.specValue}
                                  numberOfLines={2}
                                >
                                  {der.value}
                                </TextoMinimal>
                              </View>
                            ) : (
                              <View style={styles.spec} />
                            )}
                          </View>
                        ))}
                      </View>
                    ) : null}

                    {value.vin.trim() ? (
                      <View style={styles.vinRow}>
                        <TextoMinimal size={14} color={MINIMAL.servicio} style={styles.specLabel}>
                          VIN
                        </TextoMinimal>
                        <View style={styles.vinBox}>
                          <TextoMinimal
                            peso="medio"
                            size={estrecha ? 14 : 17}
                            style={styles.vinTexto}
                            numberOfLines={1}
                          >
                            {value.vin.trim()}
                          </TextoMinimal>
                        </View>
                      </View>
                    ) : null}
                  </View>

                  <Pressable
                    onPress={handleVolver}
                    style={styles.linkSecundario}
                    accessibilityRole="button"
                    accessibilityLabel="Cambiar patente"
                  >
                    <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
                      Cambiar patente
                    </TextoMinimal>
                  </Pressable>
                </>
              ) : (
                <>
                  <TextoMinimal
                    peso="semi"
                    size={estrecha ? 30 : 34}
                    style={styles.h1}
                    accessibilityRole="header"
                  >
                    Datos del vehículo
                  </TextoMinimal>
                  <TextoMinimal size={16} color={MINIMAL.tenue} style={styles.sub}>
                    Completa marca y modelo para continuar.
                  </TextoMinimal>

                  <View style={styles.manualForm}>
                    <View style={styles.manualField}>
                      <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                        Marca *
                      </TextoMinimal>
                      <TextInput
                        value={value.marca}
                        onChangeText={(marca) => onChange({ ...value, marca })}
                        placeholder="Ej. Toyota"
                        placeholderTextColor={MINIMAL.apagado}
                        style={[styles.textField, interCargada ? styles.textFieldInter : null]}
                        accessibilityLabel="Marca"
                        testID="patente-minimal-marca"
                      />
                    </View>

                    <View style={styles.manualField}>
                      <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                        Modelo *
                      </TextoMinimal>
                      <TextInput
                        value={value.modelo}
                        onChangeText={(modelo) => onChange({ ...value, modelo })}
                        placeholder="Ej. Yaris"
                        placeholderTextColor={MINIMAL.apagado}
                        style={[styles.textField, interCargada ? styles.textFieldInter : null]}
                        accessibilityLabel="Modelo"
                        testID="patente-minimal-modelo"
                      />
                    </View>

                    <View style={styles.manualRow}>
                      <View style={[styles.manualField, styles.flex]}>
                        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                          Año
                        </TextoMinimal>
                        <TextInput
                          value={value.anio}
                          onChangeText={(t) =>
                            onChange({ ...value, anio: t.replace(/\D/g, '').slice(0, 4) })
                          }
                          placeholder="2020"
                          placeholderTextColor={MINIMAL.apagado}
                          keyboardType="number-pad"
                          maxLength={4}
                          style={[styles.textField, interCargada ? styles.textFieldInter : null]}
                          accessibilityLabel="Año"
                        />
                      </View>
                      <View style={[styles.manualField, styles.flex]}>
                        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>
                          Cilindrada
                        </TextoMinimal>
                        <TextInput
                          value={value.cilindraje}
                          onChangeText={(cilindraje) => onChange({ ...value, cilindraje })}
                          placeholder="1.5 L"
                          placeholderTextColor={MINIMAL.apagado}
                          style={[styles.textField, interCargada ? styles.textFieldInter : null]}
                          accessibilityLabel="Cilindrada"
                        />
                      </View>
                    </View>
                  </View>
                </>
              )}
            </ScrollView>

            {/* Pie fijo: un solo CTA blanco */}
            <View style={styles.footer}>
              {subPaso === 'ingreso' ? (
                <>
                  <Pressable
                    onPress={handleSinPatente}
                    style={styles.linkSecundario}
                    accessibilityRole="button"
                    accessibilityLabel="Continuar sin patente"
                    testID="patente-minimal-sin-patente"
                  >
                    <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>
                      Continuar sin patente
                    </TextoMinimal>
                  </Pressable>
                  <Pressable
                    onPress={handleBuscarPress}
                    disabled={!puedeBuscar}
                    style={[styles.ctaBlanco, !puedeBuscar && styles.ctaDeshabilitado]}
                    accessibilityRole="button"
                    accessibilityLabel="Buscar vehículo"
                    accessibilityState={{ disabled: !puedeBuscar }}
                    testID="patente-minimal-buscar"
                  >
                    <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                      {buscando ? 'Buscando…' : 'Buscar vehículo'}
                    </TextoMinimal>
                  </Pressable>
                </>
              ) : subPaso === 'ficha' ? (
                <Pressable
                  onPress={handleContinuarConfirmado}
                  style={styles.ctaBlanco}
                  accessibilityRole="button"
                  accessibilityLabel="Continuar"
                  testID="patente-minimal-continuar"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                    Continuar
                  </TextoMinimal>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleContinuarConfirmado}
                  disabled={!puedeContinuarManual}
                  style={[styles.ctaBlanco, !puedeContinuarManual && styles.ctaDeshabilitado]}
                  accessibilityRole="button"
                  accessibilityLabel="Continuar"
                  accessibilityState={{ disabled: !puedeContinuarManual }}
                  testID="patente-minimal-continuar-manual"
                >
                  <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>
                    Continuar
                  </TextoMinimal>
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: MINIMAL.fondo,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  columna: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
  },
  columnaAncha: {
    maxWidth: 520,
    alignSelf: 'center',
    paddingVertical: 16,
  },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topSpacer: {
    width: 44,
    height: 44,
  },
  steps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBar: {
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#2A2A2E',
  },
  stepBarOn: {
    backgroundColor: MINIMAL.tinta,
  },
  stepTexto: {
    marginLeft: 6,
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  h1: {
    letterSpacing: -1,
    lineHeight: 38,
  },
  sub: {
    marginTop: 10,
    lineHeight: 23,
  },
  fieldLabel: {
    marginTop: 28,
    marginBottom: 12,
  },
  manualBox: {
    height: 128,
    borderRadius: 26,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  manualBoxEstrecha: {
    height: 110,
  },
  manualBoxEnfocado: {
    borderColor: 'rgba(255,255,255,0.55)',
  },
  manualBoxError: {
    borderColor: 'rgba(229,138,138,0.45)',
  },
  plateInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 42,
    fontWeight: '600',
    letterSpacing: 6,
    color: MINIMAL.tinta,
    paddingVertical: 12,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  plateInputEstrecha: {
    fontSize: 32,
    letterSpacing: 4,
  },
  plateInputInter: {
    fontFamily: 'Inter_600SemiBold',
  },
  manualHint: {
    textAlign: 'center',
    marginTop: 14,
  },
  estadoCarga: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  errorCard: {
    marginTop: 20,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: 'rgba(229,138,138,0.28)',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    alignItems: 'flex-start',
  },
  errorTexto: {
    lineHeight: 20,
  },
  errorAcciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    width: '100%',
  },
  errorBtnSec: {
    flex: 1,
    minWidth: 120,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#1A1A1D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  vcard: {
    marginTop: 24,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 28,
    padding: 22,
  },
  vtop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  vplate: {
    letterSpacing: 1.5,
  },
  grid: {
    paddingVertical: 20,
    gap: 20,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 16,
  },
  spec: {
    flex: 1,
    minWidth: 0,
  },
  specDer: {
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    paddingLeft: 18,
  },
  specLabel: {
    marginBottom: 6,
  },
  specValue: {
    letterSpacing: -0.3,
  },
  vinRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 18,
  },
  vinBox: {
    backgroundColor: '#1C1C20',
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  vinTexto: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.4,
  },
  manualForm: {
    marginTop: 24,
    gap: 16,
  },
  manualField: {
    gap: 8,
  },
  manualRow: {
    flexDirection: 'row',
    gap: 12,
  },
  textField: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: MINIMAL.tinta,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : {}),
  },
  textFieldInter: {
    fontFamily: 'Inter_400Regular',
  },
  footer: {
    paddingTop: 10,
    gap: 10,
  },
  ctaBlanco: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  ctaDeshabilitado: {
    opacity: 0.4,
  },
  linkSecundario: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
});

export default PatentePasoMinimal;
