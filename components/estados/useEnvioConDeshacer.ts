import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useAvisoBreve } from './avisos';
import { useEnvioRetenido } from './envioRetenido';

/**
 * Antes de enviar una cotización o un recordatorio: retiene 5 s con aviso y «Deshacer».
 * El aviso «enviada» solo aparece después de la confirmación del servicio (lo muestra quien envía).
 */
export function useEnvioConDeshacer(enviar: () => void | Promise<void>, texto = 'Enviando cotización…') {
  const { mostrar, cerrar } = useAvisoBreve();
  const avisoId = useRef<number | null>(null);
  const lectorRef = useRef(false);
  const cancelando = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled?.().then((v) => { lectorRef.current = Boolean(v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', (v: boolean) => { lectorRef.current = Boolean(v); });
    return () => sub?.remove?.();
  }, []);
  const retenido = useEnvioRetenido(async () => {
    avisoId.current = null;
    await enviar();
  });
  const { pendiente, pedir, deshacer, confirmar } = retenido;

  const pedirConAviso = useCallback(() => {
    if (pendiente) return;
    pedir();
    avisoId.current = mostrar({
      texto,
      duracionMs: 5000,
      // Con lector de pantalla el aviso no vence solo: al cerrarlo se envía.
      alVencer: () => {
        avisoId.current = null;
        if (lectorRef.current && !cancelando.current) confirmar();
        cancelando.current = false;
      },
      deshacer: {
        onDeshacer: () => {
          avisoId.current = null;
          deshacer();
        },
      },
    });
  }, [pendiente, pedir, mostrar, texto, deshacer]);

  const cancelar = useCallback(() => {
    cancelando.current = true;
    if (avisoId.current !== null) cerrar(avisoId.current);
    cancelando.current = false;
    avisoId.current = null;
    deshacer();
  }, [cerrar, deshacer]);

  useEffect(() => () => {
    cancelando.current = true;
    if (avisoId.current !== null) cerrar(avisoId.current);
  }, [cerrar]);

  return { pendiente, pedirEnvio: pedirConAviso, cancelar, enviarAhora: confirmar };
}
