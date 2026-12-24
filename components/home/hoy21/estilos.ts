import { TYPOGRAPHY, COLORS, platformShadow } from '@/app/design-system/tokens';
import type { EstadoHoy } from './modelo';

/** Superficies y tinta de la pantalla 2.1 Hoy. */
export const HOY = {
  lienzo: '#F4F4F6',
  lienzoWeb: '#F5F5F7',
  papel: '#FFFFFF',
  borde: 'rgba(15, 23, 42, 0.06)',
  linea: '#EFEFEF',
  riel: '#E9E9EE',
  suave: '#EDEDF0',
  tinta: '#1F1F23',
  gris: '#6B7280',
  marca: COLORS.institutional.primary,
  marcaSuave: '#FFF0F6',
} as const;

export const FUENTE = TYPOGRAPHY.fontFamily;

export const RADIO = 14;

export const SOMBRA = platformShadow({
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
});

export const TARJETA = {
  backgroundColor: HOY.papel,
  borderRadius: RADIO,
  borderWidth: 1,
  borderColor: HOY.borde,
  ...SOMBRA,
};

export const COLOR_ESTADO: Record<EstadoHoy, string> = {
  revision: '#7A5B00',
  pedido: '#1D4ED8',
  agendar: '#C4155F',
  aceptada: '#0A6B4A',
  taller: '#1D4ED8',
  seguir: '#9F2D20',
  vista: '#9F2D20',
  enviada: '#4B5563',
  rechazada: '#8E1F2F',
};

export const texto = {
  titulo: { fontFamily: FUENTE.sansSemiBold, fontSize: 16, lineHeight: 22, color: HOY.tinta },
  cuerpo: { fontFamily: FUENTE.sansRegular, fontSize: 14, lineHeight: 20, color: HOY.tinta },
  menor: { fontFamily: FUENTE.sansRegular, fontSize: 13, lineHeight: 18, color: HOY.gris },
  fuerte: { fontFamily: FUENTE.sansSemiBold, fontSize: 14, lineHeight: 20, color: HOY.tinta },
  cifra: { fontVariant: ['tabular-nums' as const] },
};
