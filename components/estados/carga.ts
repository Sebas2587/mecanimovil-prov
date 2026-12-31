import { useEffect, useRef, useState } from 'react';

export const CARGA_DEMORA_MS = 300;
export const CARGA_MINIMA_MS = 400;
export const CARGA_LARGA_MS = 10_000;

/** Evita parpadeos: la carga se ve solo si dura más de 300 ms y se mantiene al menos 400 ms. tarde: pasó de 10 s. */
export function useCargaVisible(cargando: boolean, opciones?: { demoraMs?: number; minimaMs?: number; largaMs?: number }) {
  const demora = opciones?.demoraMs ?? CARGA_DEMORA_MS;
  const minima = opciones?.minimaMs ?? CARGA_MINIMA_MS;
  const larga = opciones?.largaMs ?? CARGA_LARGA_MS;
  const [visible, setVisible] = useState(false);
  const [tarde, setTarde] = useState(false);
  const desde = useRef<number | null>(null);

  useEffect(() => {
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    let t3: ReturnType<typeof setTimeout> | undefined;
    if (cargando) {
      t1 = setTimeout(() => {
        desde.current = Date.now();
        setVisible(true);
      }, demora);
      t3 = setTimeout(() => setTarde(true), larga);
    } else {
      setTarde(false);
      if (desde.current !== null) {
        const resta = minima - (Date.now() - desde.current);
        if (resta > 0) {
          t2 = setTimeout(() => { desde.current = null; setVisible(false); }, resta);
        } else {
          desde.current = null;
          setVisible(false);
        }
      } else {
        setVisible(false);
      }
    }
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [cargando, demora, minima, larga]);

  return { visible, tarde };
}

export type FaseContenido = 'carga' | 'error' | 'vacio' | 'contenido';

/** Vacío solo si la consulta terminó bien y no hay datos; si falla, error. */
export function faseContenido(p: { cargando: boolean; error: boolean; cantidad: number; hayDatosPrevios?: boolean }): FaseContenido {
  if (p.cantidad > 0 || p.hayDatosPrevios) return 'contenido';
  if (p.cargando) return 'carga';
  if (p.error) return 'error';
  return 'vacio';
}
