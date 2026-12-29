import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';

/**
 * Carga Inter solo cuando una pantalla migrada lo pide (sin bloquear el arranque global).
 * Mientras carga, el texto usa la fuente del sistema; al cargar, Inter.
 */
export function useFuenteMinimal(): boolean {
  const [cargada] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  return cargada;
}
