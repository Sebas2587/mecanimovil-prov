import {
  TYPOGRAPHY,
  COLORS,
  SURFACE,
  SURFACE_RADIUS,
  SURFACE_ELEVATION,
} from '@/app/design-system/tokens';
import type { EstadoHoy } from './modelo';

/** Superficies y tinta de la pantalla 2.1 Hoy; los valores viven en el sistema de diseño. */
export const HOY = {
  lienzo: SURFACE.canvas,
  lienzoWeb: SURFACE.canvasWide,
  papel: SURFACE.paper,
  borde: SURFACE.border,
  linea: SURFACE.hairline,
  riel: SURFACE.rail,
  suave: SURFACE.soft,
  tinta: SURFACE.ink,
  gris: SURFACE.neutral,
  marca: COLORS.institutional.primary,
  marcaSuave: SURFACE.brandSoft,
} as const;

export const FUENTE = TYPOGRAPHY.fontFamily;

export const RADIO = SURFACE_RADIUS.card;

export const SOMBRA = SURFACE_ELEVATION;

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
