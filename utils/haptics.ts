import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** Respuesta táctil. En web no hace nada; un fallo del motor nunca interrumpe la acción. */
function vibrar(efecto: () => Promise<void>) {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  try {
    void efecto()?.catch(() => {});
  } catch {
    // Módulo nativo ausente en este binario.
  }
}

export const haptics = {
  /** Cambiar de pestaña o filtro. */
  seleccion: () => vibrar(() => Haptics.selectionAsync()),
  /** Tocar un KPI, abrir una hoja o seguir un enlace. */
  ligero: () => vibrar(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Acción principal o fila deslizada. */
  medio: () => vibrar(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  /** La acción terminó bien. */
  exito: () => vibrar(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
