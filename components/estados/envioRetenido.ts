import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export const RETENCION_ENVIO_MS = 5000;

/**
 * Retiene un envío 5 s con «Deshacer». Si se deshace, no se envía.
 * Con lector de pantalla espera hasta que la persona confirme o deshaga.
 */
export function useEnvioRetenido(enviar: () => void | Promise<void>) {
  const [pendiente, setPendiente] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enviarRef = useRef(enviar);
  enviarRef.current = enviar;

  const limpiar = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const confirmar = useCallback(() => {
    limpiar();
    setPendiente(false);
    void enviarRef.current();
  }, []);

  const deshacer = useCallback(() => {
    limpiar();
    setPendiente(false);
  }, []);

  const pedir = useCallback(() => {
    if (timer.current) return;
    setPendiente(true);
    AccessibilityInfo.isScreenReaderEnabled?.()
      .then((lector) => {
        if (!lector) timer.current = setTimeout(confirmar, RETENCION_ENVIO_MS);
      })
      .catch(() => {
        timer.current = setTimeout(confirmar, RETENCION_ENVIO_MS);
      });
    if (!AccessibilityInfo.isScreenReaderEnabled) timer.current = setTimeout(confirmar, RETENCION_ENVIO_MS);
  }, [confirmar]);

  useEffect(() => () => limpiar(), []);

  return { pendiente, pedir, deshacer, confirmar };
}
