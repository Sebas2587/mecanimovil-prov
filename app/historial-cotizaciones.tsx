import React from 'react';
import { Stack } from 'expo-router';
import { HistorialCotizacionesMinimal } from '@/components/minimal/HistorialCotizacionesMinimal';

export default function HistorialCotizacionesScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <HistorialCotizacionesMinimal />
    </>
  );
}
