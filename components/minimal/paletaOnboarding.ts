import { COLORS } from '@/app/design-system/tokens';

/**
 * Paleta oscura del onboarding. Conserva las claves institucionales para no
 * cambiar la lógica de las pantallas; solo cambia los colores.
 */
export const ONBOARDING_OSCURO = {
  ...COLORS.institutional,
  canvas: '#0A0A0B',
  paper: '#141416',
  surfaceSoft: '#1F1F23',
  surfaceStrong: '#26262B',
  ink: '#F5F5F7',
  body: '#C7C7CC',
  muted: '#A1A1A6',
  mutedSoft: '#8E8E95',
  hairline: 'rgba(255,255,255,0.09)',
  hairlineSoft: 'rgba(255,255,255,0.06)',
  primary: '#F5F5F7',
  primaryActive: '#D4D4D8',
  primaryDisabled: '#3A3A40',
  onPrimary: '#FFFFFF',
  semanticUp: '#6FD39A',
  semanticDown: '#E58A8A',
  accentYellow: '#E2C27A',
};
