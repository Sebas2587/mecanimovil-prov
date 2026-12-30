import React from 'react';
import { useRouter } from 'expo-router';
import EncabezadoMinimal from '@/components/minimal/EncabezadoMinimal';

interface OnboardingHeaderProps {
  title: string;
  subtitle?: string;
  currentStep: number;
  totalSteps: number;
  canGoBack?: boolean;
  backPath?: string;
  /** Conservado por compatibilidad; el encabezado común no muestra ilustraciones. */
  icon?: string;
}

export default function OnboardingHeader({
  title,
  subtitle,
  currentStep,
  totalSteps,
  canGoBack = true,
  backPath,
}: OnboardingHeaderProps) {
  const router = useRouter();
  const handleGoBack = () => {
    if (backPath) {
      router.push(backPath as any);
    } else {
      router.back();
    }
  };

  return (
    <EncabezadoMinimal
      title={title}
      subtitle={subtitle}
      onBack={canGoBack ? handleGoBack : undefined}
      backLabel="Paso anterior"
      progress={{ current: currentStep, total: totalSteps }}
    />
  );
}
