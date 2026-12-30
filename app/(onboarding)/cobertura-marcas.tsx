import { ONBOARDING_OSCURO } from '@/components/minimal/paletaOnboarding';
import React, { useMemo, useState, useCallback, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { TextoOnboarding as Text } from '@/components/minimal/textoOnboarding';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import OnboardingHeader from '@/components/OnboardingHeader';
import {
  OnboardingScreenLayout,
  OnboardingPrimaryButton,
} from '@/components/onboarding';
import { InstitutionalIcon } from '@/components/ui/InstitutionalIcon';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { COLORS } from '@/app/design-system/tokens';
import { onboardingStyles } from '@/components/minimal/onboardingOscuro';
import { useOnboardingDraft } from '@/context/OnboardingDraftContext';
import { buildOnboardingHref, clearModalityDownstreamSelections, mergeRouteParamsIntoDraft } from '@/utils/onboardingDraftParams';
import { readRouteParam } from '@/utils/extractApiList';
import { showAlert } from '@/utils/platformAlert';
import { MINIMAL_TEXTO } from '@/components/minimal/tokens';

const I = ONBOARDING_OSCURO;

type ModoCobertura = 'multimarca' | 'especialista';

export default function CoberturaMarcasScreen() {
  const rawParams = useLocalSearchParams();
  const { tipo, ...otherParams } = rawParams;
  const router = useRouter();
  const { draft, patchDraft } = useOnboardingDraft();
  const [modo, setModo] = useState<ModoCobertura | null>(null);
  const { height } = useWindowDimensions();
  const isCompact = height < 760;

  const tipoStr = useMemo(
    () => (Array.isArray(tipo) ? tipo[0] : tipo) as string | undefined,
    [tipo]
  );

  const esMultimarcaParamKey = readRouteParam(rawParams.es_multimarca) ?? '';
  const draftRef = useRef(draft);
  draftRef.current = draft;

  useFocusEffect(
    useCallback(() => {
      const partial = mergeRouteParamsIntoDraft(
        draftRef.current,
        rawParams as Record<string, string | string[] | undefined>,
      );
      if (Object.keys(partial).length > 0) {
        patchDraft(partial);
      }
      const merged = { ...draftRef.current, ...partial };
      if (merged.es_multimarca === true) setModo('multimarca');
      else if (merged.es_multimarca === false) setModo('especialista');
    }, [esMultimarcaParamKey, patchDraft, rawParams]),
  );

  const selectModo = (next: ModoCobertura) => {
    const nextEsMultimarca = next === 'multimarca';
    const prevEsMultimarca = draftRef.current.es_multimarca;
    const modalityChanged =
      prevEsMultimarca !== null && prevEsMultimarca !== nextEsMultimarca;

    setModo(next);

    if (modalityChanged) {
      patchDraft({
        es_multimarca: nextEsMultimarca,
        ...clearModalityDownstreamSelections(),
      });
      return;
    }

    patchDraft({ es_multimarca: nextEsMultimarca });
  };

  const getBackPath = () => buildOnboardingHref('/(onboarding)/informacion-basica', draft);

  const handleContinuar = () => {
    if (!modo) {
      showAlert('Elige un tipo de cobertura', 'Selecciona Multimarca o Especialista para continuar.');
      return;
    }

    if (!tipoStr || (tipoStr !== 'taller' && tipoStr !== 'mecanico')) {
      showAlert('Error', 'Tipo de proveedor no válido. Por favor, vuelve al inicio.');
      router.replace('/(onboarding)/tipo-cuenta');
      return;
    }

    const isMultimarca = modo === 'multimarca';
    const merged = {
      ...draft,
      ...mergeRouteParamsIntoDraft(draft, rawParams as Record<string, string | string[] | undefined>),
    };

    const nextDraft = {
      ...merged,
      es_multimarca: isMultimarca,
      marcas: isMultimarca ? [] : merged.marcas,
      marcas_meta: isMultimarca ? [] : merged.marcas_meta,
    };

    patchDraft({
      es_multimarca: nextDraft.es_multimarca,
      marcas: nextDraft.marcas,
      marcas_meta: nextDraft.marcas_meta,
      servicios_seleccionados: nextDraft.servicios_seleccionados,
    });

    if (modo === 'multimarca') {
      router.push(buildOnboardingHref('/(onboarding)/catalogo-servicios-marcas', nextDraft) as any);
      return;
    }

    router.push(buildOnboardingHref('/(onboarding)/seleccion-marcas', nextDraft) as any);
  };

  const footerLabel = modo === 'multimarca'
    ? 'Continuar a servicios'
    : modo === 'especialista'
      ? 'Elegir marcas'
      : 'Selecciona una opción';

  return (
    <OnboardingScreenLayout
      scrollProps={{ scrollEnabled: false, bounces: false }}
      footer={
        <OnboardingPrimaryButton
          label={footerLabel}
          onPress={handleContinuar}
          disabled={!modo}
        />
      }
    >
      <OnboardingHeader
        title="Tipo de cobertura"
        subtitle="Elige cómo te encuentran los clientes."
        currentStep={3}
        totalSteps={modo === 'especialista' ? 6 : 5}
        icon="car"
        backPath={getBackPath()}
      />

      <View style={styles.optionsStack}>
        <TouchableOpacity
          style={[onboardingStyles.optionCard, modo === 'multimarca' && onboardingStyles.optionCardSelected]}
          onPress={() => selectModo('multimarca')}
          activeOpacity={0.85}
        >
          <View style={onboardingStyles.optionCardBody}>
            <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
<InstitutionalIcon
                name="globe-outline"
                size={22}
                color={modo === 'multimarca' ? I.primary : I.muted}
                strokeWidth={ICON_STROKE_WIDTH}
              />
</View>
<View style={{ flex: 1, minWidth: 0 }}>
<Text
                style={[
                  onboardingStyles.optionTitle,
                  modo === 'multimarca' && onboardingStyles.optionTitleSelected,
                ]}
              >
                Multimarca
              </Text>
            <Text style={onboardingStyles.optionDescription}>
              Recibes vehículos de todas las marcas.
            </Text>
            <Text style={styles.compactHint}>Pasas directo a configurar servicios.</Text>
</View>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[onboardingStyles.optionCard, modo === 'especialista' && onboardingStyles.optionCardSelected]}
          onPress={() => selectModo('especialista')}
          activeOpacity={0.85}
        >
          <View style={onboardingStyles.optionCardBody}>
            <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
<InstitutionalIcon
                name="car-outline"
                size={22}
                color={modo === 'especialista' ? I.primary : I.muted}
                strokeWidth={ICON_STROKE_WIDTH}
              />
</View>
<View style={{ flex: 1, minWidth: 0 }}>
<Text
                style={[
                  onboardingStyles.optionTitle,
                  modo === 'especialista' && onboardingStyles.optionTitleSelected,
                ]}
              >
                Especialista
              </Text>
            <Text style={onboardingStyles.optionDescription}>
              Solo las marcas que elijas.
            </Text>
            <Text style={styles.compactHint}>Luego eliges hasta 5 marcas.</Text>
</View>
          </View>
        </TouchableOpacity>
      </View>

      {!modo ? <Text style={onboardingStyles.noticeText}>Elige una opción para continuar.</Text> : null}
    </OnboardingScreenLayout>
  );
}

const styles = StyleSheet.create({
  optionsStack: {
    gap: 12,
    marginBottom: 24,
  },
  compactCardBody: {
    paddingVertical: 12,
  },
  compactHint: {
    marginTop: 4,
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    fontFamily: 'Inter_400Regular',
    color: I.muted,
    lineHeight: 20,
  },
});
