import React from 'react';
import { View } from 'react-native';
import { TextoOnboarding as Text } from '@/components/minimal/textoOnboarding';
import { onboardingStyles } from '@/components/minimal/onboardingOscuro';

export default function OnboardingNotice({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={onboardingStyles.noticeText}>{children}</Text>
    </View>
  );
}
