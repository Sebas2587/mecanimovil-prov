/** Puntos donde se detiene la hoja, como fracción del alto disponible. */
export const PUNTOS = [0.42, 0.68, 0.94] as const;

export type Destino = number | 'cerrar';

/**
 * Elige dónde queda la hoja al soltarla. La velocidad (px/s, positiva hacia
 * abajo) proyecta el gesto: un tirón corto basta para pasar al punto siguiente.
 */
export function elegirDestino(alto: number, velocidadY: number, disponible: number): Destino {
  'worklet';
  const proyectado = alto - velocidadY * 0.18;
  if (proyectado < disponible * PUNTOS[0] - 90) return 'cerrar';
  let mejor = disponible * PUNTOS[0];
  for (let i = 1; i < PUNTOS.length; i += 1) {
    const punto = disponible * PUNTOS[i];
    if (Math.abs(punto - proyectado) < Math.abs(mejor - proyectado)) mejor = punto;
  }
  return mejor;
}
