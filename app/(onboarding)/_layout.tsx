import { Stack } from 'expo-router';
import { ProveedorFuenteOnboarding } from '@/components/minimal/textoOnboarding';
import { OnboardingDraftProvider } from '@/context/OnboardingDraftContext';

export default function OnboardingLayout() {
  return (
    <OnboardingDraftProvider>
    <ProveedorFuenteOnboarding>
    <Stack
      screenOptions={{
        presentation: 'card',
        animation: 'slide_from_right',
        gestureDirection: 'horizontal',
      }}
    >
      <Stack.Screen 
        name="tipo-cuenta" 
        options={{ 
          title: 'Tipo de cuenta',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="informacion-basica" 
        options={{ 
          title: 'Información básica',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="especialidades" 
        options={{ 
          title: 'Especialidades',
          headerShown: false 
        }} 
      />
      <Stack.Screen
        name="cobertura-marcas"
        options={{
          title: 'Tipo de cobertura',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="seleccion-marcas"
        options={{
          title: 'Marcas que atiendes',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="marcas"
        options={{
          title: 'Marcas de vehículos',
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="catalogo-servicios-marcas"
        options={{
          title: 'Servicios por marca',
          headerShown: false,
        }}
      />
      <Stack.Screen 
        name="documentacion" 
        options={{ 
          title: 'Documentación',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="finalizar" 
        options={{ 
          title: 'Finalizar registro',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="revision" 
        options={{ 
          title: 'En revisión',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="subir-documentos" 
        options={{ 
          title: 'Subir documentos',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="cuenta-en-revision" 
        options={{ 
          title: 'Cuenta en revisión',
          headerShown: false 
        }} 
      />
      <Stack.Screen 
        name="finalizar-basico" 
        options={{ 
          title: 'Finalizar registro básico',
          headerShown: false 
        }} 
      />
    </Stack>
    </ProveedorFuenteOnboarding>
    </OnboardingDraftProvider>
  );
} 