import { Platform } from 'react-native';

/** Con el teclado abierto, deja el campo enfocado visible por encima del botón fijo. */
export function desplazarAlFoco(e: { target?: unknown }) {
  if (Platform.OS !== 'web') return;
  const el = e?.target as { scrollIntoView?: (o: ScrollIntoViewOptions) => void } | undefined;
  setTimeout(() => el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 250);
}
