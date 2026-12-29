/**
 * Tokens del nuevo estilo minimalista oscuro (diseño «taller minimal», v5).
 * Acotados a las pantallas migradas: NO reemplazan el tema global.
 */
export const MINIMAL = {
  fondo: '#0A0A0B',
  tarjeta: '#141416',
  tarjetaActiva: '#18181B',
  elevado: '#1F1F23',
  chip: '#121214',
  accionSecundaria: '#26262B',
  borde: 'rgba(255,255,255,0.07)',
  bordeChip: 'rgba(255,255,255,0.09)',
  bordePlaca: 'rgba(255,255,255,0.08)',
  tinta: '#F5F5F7',
  tintaSuave: '#D4D4D8',
  secundario: '#C7C7CC',
  filtro: '#B4B4BA',
  tenue: '#A1A1A6',
  servicio: '#9C9CA3',
  apagado: '#8E8E95',
  blanco: '#F5F5F7',
  sobreBlanco: '#0A0A0B',
} as const;

/** Color solo para estados: texto y punto del tono, fondo translúcido. */
export const MINIMAL_ESTADO = {
  ok: { texto: '#6FD39A', fondo: 'rgba(111,211,154,0.10)' },
  enviada: { texto: '#8FB4F5', fondo: 'rgba(143,180,245,0.10)' },
  borrador: { texto: '#A1A1A6', fondo: 'rgba(255,255,255,0.06)' },
  agendada: { texto: '#C9B8F5', fondo: 'rgba(201,184,245,0.10)' },
  vista: { texto: '#C9B8F5', fondo: 'rgba(201,184,245,0.10)' },
  parcial: { texto: '#E2C27A', fondo: 'rgba(226,194,122,0.12)' },
  vencer: { texto: '#E7A07A', fondo: 'rgba(231,160,122,0.12)' },
  rechazada: { texto: '#E58A8A', fondo: 'rgba(229,138,138,0.10)' },
} as const;

export type TonoEstadoMinimal = keyof typeof MINIMAL_ESTADO;

export const MINIMAL_RADIO = {
  tarjeta: 22,
  resumen: 22,
  pildora: 999,
  placa: 8,
} as const;

export const MINIMAL_FUENTE = {
  regular: 'Inter_400Regular',
  medio: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  negrita: 'Inter_700Bold',
} as const;
