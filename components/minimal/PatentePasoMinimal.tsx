import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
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
import { BloqueSkeletonMinimal } from '@/components/minimal/CotizadorSkeletonMinimal';
import { compactarPatente, consultarPatente } from '@/services/vehiculoService';
import type { ConsultaPatenteResponse } from '@/services/vehiculoService';
import type { VehiculoPatenteState } from '@/components/chats/VehiculoPatenteSection';
import { VEHICULO_PATENTE_VACIO } from '@/components/chats/VehiculoPatenteSection';
import {
  camposFichaVehiculo,
  clasificarErrorPatente,
  formatearPatenteIngreso,
  mapearConsultaPatente,
} from '@/utils/consultaPatente';
import { haptics } from '@/utils/haptics';

const CampoAnimado = Animated.createAnimatedComponent(TextInput);

type Estado = 'vacio' | 'buscando' | 'ficha' | 'error' | 'manual';
type Resultado =
  | { ok: true; datos: ConsultaPatenteResponse }
  | { ok: false; error: unknown };

type Props = {
  value: VehiculoPatenteState;
  onChange: (next: VehiculoPatenteState) => void;
  onCerrar: () => void;
  onContinuar: () => void;
  onCuotaError?: (mensaje: string) => void;
};

/** Expande el contenedor a la altura de su contenido, con fade y un desplazamiento corto. */
function Aparicion({ children, reducir }: { children: React.ReactNode; reducir: boolean }) {
  const progreso = useSharedValue(reducir ? 1 : 0);
  const altura = useSharedValue(0);
  const [altoMedido, setAltoMedido] = useState(0);
  const [terminado, setTerminado] = useState(reducir);
  const medido = altoMedido > 0;

  useEffect(() => {
    altura.set(altoMedido);
  }, [altoMedido, altura]);

  useEffect(() => {
    if (!medido || reducir) return;
    progreso.set(withTiming(1, { duration: 340, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(() => setTerminado(true), 360);
    return () => clearTimeout(t);
  }, [medido, progreso, reducir]);

  const animando = medido && !terminado && !reducir;
  const contenedor = useAnimatedStyle(() => ({
    height: animando ? altura.value * progreso.value : ('auto' as const),
    opacity: progreso.value,
    overflow: 'hidden',
  }));
  const contenido = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progreso.value) * 12 }],
  }));

  return (
    <Animated.View style={contenedor}>
      <Animated.View
        style={[styles.medida, animando ? styles.medidaAbsoluta : null, contenido]}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          if (h > 0) setAltoMedido(h);
        }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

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
  const reducir = useReducedMotion();
  const estrecha = width < 360;
  const ancha = width >= 768;

  const [estado, setEstado] = useState<Estado>(() => (value.desdePatente ? 'ficha' : 'vacio'));
  const [textoPatente, setTextoPatente] = useState(() => formatearPatenteIngreso(value.patente));
  const [enfocado, setEnfocado] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);
  const patenteActualRef = useRef(compactarPatente(value.patente));
  const secuenciaRef = useRef(0);
  const consultasRef = useRef(new Map<string, Promise<Resultado>>());
  const [haBuscado, setHaBuscado] = useState(Boolean(value.desdePatente));

  useEffect(() => () => {
    secuenciaRef.current += 1;
  }, []);

  const cerrarTeclado = useCallback(() => {
    inputRef.current?.blur();
    Keyboard.dismiss();
  }, []);

  const ejecutarConsulta = useCallback(
    async (raw: string, opts?: { forzar?: boolean }) => {
      const compacta = compactarPatente(raw);
      if (compacta.length < 5) return;
      cerrarTeclado();
      setHaBuscado(true);
      const secuencia = ++secuenciaRef.current;
      setEstado('buscando');
      setErrorMsg(null);

      let consulta = consultasRef.current.get(compacta);
      if (!consulta || opts?.forzar) {
        consulta = consultarPatente(compacta).then(
          (datos): Resultado => ({ ok: true, datos }),
          (error): Resultado => ({ ok: false, error }),
        );
        consultasRef.current.set(compacta, consulta);
      }
      const resultado = await consulta;
      if (secuencia !== secuenciaRef.current || patenteActualRef.current !== compacta) return;

      if (resultado.ok) {
        onChange(mapearConsultaPatente(resultado.datos, compacta));
        setEstado('ficha');
        haptics.exito();
      } else {
        const { esCuota, mensaje } = clasificarErrorPatente(resultado.error);
        onChange({ ...VEHICULO_PATENTE_VACIO, patente: compacta });
        setErrorMsg(mensaje);
        setEstado('error');
        if (esCuota) onCuotaError?.(mensaje);
      }
    },
    [cerrarTeclado, onChange, onCuotaError],
  );

  const handlePatenteChange = useCallback(
    (text: string) => {
      const formateada = formatearPatenteIngreso(text);
      const compacta = compactarPatente(formateada);
      setTextoPatente(formateada);
      if (compacta === patenteActualRef.current) return;
      patenteActualRef.current = compacta;
      secuenciaRef.current += 1;
      setEstado('vacio');
      setErrorMsg(null);
      onChange({ ...VEHICULO_PATENTE_VACIO, patente: compacta });

      if (compacta.length === 6) {
        void ejecutarConsulta(compacta);
      }
    },
    [ejecutarConsulta, onChange],
  );

  const compactaActual = compactarPatente(textoPatente);

  const handleEnviar = useCallback(() => {
    const compacta = patenteActualRef.current;
    if (compacta.length >= 5 && estado === 'vacio') {
      void ejecutarConsulta(compacta);
    } else {
      cerrarTeclado();
    }
  }, [cerrarTeclado, ejecutarConsulta, estado]);

  const handleReintentar = useCallback(() => {
    haptics.ligero();
    void ejecutarConsulta(patenteActualRef.current, { forzar: true });
  }, [ejecutarConsulta]);

  const handleSinPatente = useCallback(() => {
    haptics.seleccion();
    secuenciaRef.current += 1;
    cerrarTeclado();
    onChange({ ...VEHICULO_PATENTE_VACIO });
    onContinuar();
  }, [cerrarTeclado, onChange, onContinuar]);

  const handleCompletarManual = useCallback(() => {
    haptics.seleccion();
    setEstado('manual');
  }, []);

  const handleContinuar = useCallback(() => {
    haptics.medio();
    cerrarTeclado();
    onContinuar();
  }, [cerrarTeclado, onContinuar]);

  const campos = useMemo(() => camposFichaVehiculo(value), [value]);
  const filasFicha = useMemo(() => {
    const out: [typeof campos[number], typeof campos[number] | null][] = [];
    for (let i = 0; i < campos.length; i += 2) {
      out.push([campos[i], campos[i + 1] ?? null]);
    }
    return out;
  }, [campos]);

  const puedeContinuarManual = Boolean(value.marca.trim() && value.modelo.trim());
  const mostrarContinuar = estado === 'ficha' || (estado === 'manual' && puedeContinuarManual);

  const compacto = useSharedValue(estado !== 'vacio' ? 1 : 0);
  useEffect(() => {
    const destino = estado !== 'vacio' || (haBuscado && compactaActual.length > 0) ? 1 : 0;
    compacto.value = reducir
      ? destino
      : withTiming(destino, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [compacto, compactaActual, estado, haBuscado, reducir]);

  const altoInicial = estrecha ? 110 : 128;
  const fuenteInicial = estrecha ? 32 : 42;
  const cajaAnimada = useAnimatedStyle(() => ({
    height: interpolate(compacto.value, [0, 1], [altoInicial, 76]),
    borderRadius: interpolate(compacto.value, [0, 1], [26, 20]),
  }));
  const textoAnimado = useAnimatedStyle(() => ({
    fontSize: interpolate(compacto.value, [0, 1], [fuenteInicial, estrecha ? 26 : 30]),
    letterSpacing: interpolate(compacto.value, [0, 1], [estrecha ? 4 : 6, 3]),
  }));

  const cta = useSharedValue(0);
  useEffect(() => {
    if (!mostrarContinuar) {
      cta.value = 0;
      return;
    }
    cta.value = reducir ? 1 : withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) });
  }, [cta, mostrarContinuar, reducir]);
  const ctaAnimado = useAnimatedStyle(() => ({
    opacity: cta.value,
    transform: [{ translateY: (1 - cta.value) * 16 }],
  }));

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
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
          <View style={[styles.columna, ancha && styles.columnaAncha]}>
            <View style={styles.topBar}>
              <BotonIconoMinimal onPress={onCerrar} label="Cerrar" testID="patente-minimal-volver">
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
              <TextoMinimal peso="semi" size={estrecha ? 30 : 34} style={styles.h1} accessibilityRole="header">
                {estado === 'ficha' ? 'Confirma el auto' : 'Ingresa la patente'}
              </TextoMinimal>
              <TextoMinimal size={estrecha ? 15 : 16} color={MINIMAL.tenue} style={styles.sub}>
                {estado === 'ficha'
                  ? 'Revisa que los datos sean correctos.'
                  : estrecha ? 'Escribe la patente de tu auto.' : 'Escribe las letras y los números del auto.'}
              </TextoMinimal>

              <TextoMinimal peso="medio" size={15} color={MINIMAL.secundario} style={styles.fieldLabel}>
                Patente
              </TextoMinimal>

              <Animated.View
                style={[
                  styles.manualBox,
                  cajaAnimada,
                  enfocado && styles.manualBoxEnfocado,
                  estado === 'error' && styles.manualBoxError,
                ]}
              >
                <CampoAnimado
                  ref={inputRef}
                  value={textoPatente}
                  onChangeText={handlePatenteChange}
                  onFocus={() => setEnfocado(true)}
                  onBlur={() => setEnfocado(false)}
                  onSubmitEditing={handleEnviar}
                  placeholder="ABCD 12"
                  placeholderTextColor="#3A3A40"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={7}
                  returnKeyType="search"
                  accessibilityLabel="Patente"
                  testID="patente-minimal-input"
                  style={[
                    styles.plateInput,
                    estrecha && styles.plateInputEstrecha,
                    interCargada ? styles.plateInputInter : null,
                    textoAnimado,
                  ]}
                />
              </Animated.View>

              {estado === 'buscando' ? (
                <Aparicion key={'carga-' + compactaActual} reducir={reducir}>
                  <View testID="patente-minimal-cargando" accessibilityLiveRegion="polite">
                    <BloqueSkeletonMinimal lineas={2} etiqueta="Consultando patente…" />
                  </View>
                </Aparicion>
              ) : null}

              {estado === 'error' && errorMsg ? (
                <Aparicion key={'error-' + compactaActual} reducir={reducir}>
                  <View style={styles.resultado}>
                    <View style={styles.errorCard} testID="patente-minimal-error" accessibilityLiveRegion="polite">
                      <EstadoPildora etiqueta="No encontrada" tono="rechazada" />
                      <TextoMinimal size={14} color={MINIMAL.secundario} style={styles.errorTexto}>
                        {errorMsg}
                      </TextoMinimal>
                      <View style={styles.errorAcciones}>
                        <Pressable
                          onPress={handleReintentar}
                          style={styles.errorBtnSec}
                          accessibilityRole="button"
                          accessibilityLabel="Reintentar"
                          testID="patente-minimal-reintentar"
                        >
                          <RotateCw size={15} color={MINIMAL.tinta} strokeWidth={1.8} />
                          <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>Reintentar</TextoMinimal>
                        </Pressable>
                        <Pressable
                          onPress={handleCompletarManual}
                          style={styles.errorBtnSec}
                          accessibilityRole="button"
                          accessibilityLabel="Completar a mano"
                          testID="patente-minimal-manual"
                        >
                          <TextoMinimal peso="medio" size={14} color={MINIMAL.tinta}>Completar a mano</TextoMinimal>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </Aparicion>
              ) : null}

              {estado === 'ficha' ? (
                <Aparicion key={'ficha-' + compactaActual} reducir={reducir}>
                  <View style={styles.resultado}>
                    <View style={styles.vcard} testID="patente-minimal-ficha">
                      <View style={styles.vtop}>
                        <TextoMinimal peso="semi" size={17} style={styles.flex} numberOfLines={1}>
                          {[value.marca, value.modelo].filter(Boolean).join(' ') || 'Vehículo'}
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
                  </View>
                </Aparicion>
              ) : null}

              {estado === 'manual' ? (
                <Aparicion key={'manual-' + compactaActual} reducir={reducir}>
                  <View style={[styles.manualForm, styles.resultado]} testID="patente-minimal-formulario-manual">
                    <TextoMinimal peso="semi" size={17} style={styles.manualTitulo}>
                      Completa los datos del vehículo
                    </TextoMinimal>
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
                </Aparicion>
              ) : null}
            </ScrollView>

            <View style={styles.footer}>
              {mostrarContinuar ? (
                <Animated.View style={ctaAnimado}>
                  <Pressable
                    onPress={handleContinuar}
                    style={styles.ctaBlanco}
                    accessibilityRole="button"
                    accessibilityLabel="Continuar"
                    testID={estado === 'manual' ? 'patente-minimal-continuar-manual' : 'patente-minimal-continuar'}
                  >
                    <TextoMinimal peso="semi" size={17} color={MINIMAL.sobreBlanco}>Continuar</TextoMinimal>
                  </Pressable>
                </Animated.View>
              ) : (
                <Pressable
                  onPress={handleSinPatente}
                  style={styles.linkSecundario}
                  accessibilityRole="button"
                  accessibilityLabel="Continuar sin patente"
                  testID="patente-minimal-sin-patente"
                >
                  <TextoMinimal peso="medio" size={15} color={MINIMAL.tenue}>Continuar sin patente</TextoMinimal>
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
    ...(Platform.OS === 'web' ? ({ minHeight: '100dvh' } as Record<string, string>) : {}),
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
    marginTop: 22,
    marginBottom: 10,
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
    paddingVertical: 0,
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
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  errorCard: {
    marginTop: 0,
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
  medida: {
    width: '100%',
  },
  medidaAbsoluta: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  resultado: {
    paddingTop: 16,
  },
  manualTitulo: {
    marginBottom: 2,
  },
  vcard: {
    marginTop: 0,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 28,
    padding: 20,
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
    marginTop: 0,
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
    minHeight: 70,
    paddingTop: 10,
    justifyContent: 'flex-end',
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
