import { platformShadow } from './platformShadow';

/** Superficies armónicas: lienzo neutro, papel elevado y tinta (nacieron en 2.1 Hoy). */
export const SURFACE = {
  canvas: '#F4F4F6',
  canvasWide: '#F5F5F7',
  paper: '#FFFFFF',
  border: 'rgba(15, 23, 42, 0.06)',
  hairline: '#EFEFEF',
  rail: '#E9E9EE',
  soft: '#EDEDF0',
  ink: '#1F1F23',
  neutral: '#6B7280',
  brandSoft: '#FFF0F6',
  /** Fondo translúcido de la barra inferior: con blur (iOS/web) y sin él (Android). */
  translucent: 'rgba(255, 255, 255, 0.78)',
  translucentSolid: 'rgba(255, 255, 255, 0.94)',
} as const;

export const SURFACE_RADIUS = { card: 14, control: 10 } as const;

export const SURFACE_ELEVATION = platformShadow({
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
});
