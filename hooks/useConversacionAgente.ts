import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { preguntar, sesionNueva, type Historial } from '@/services/agenteTallerService';
import type { Turno } from '@/utils/agenteTaller/tipos';
import { haptics } from '@/utils/haptics';
import { abrirWhatsapp } from '@/utils/agenteTaller/abrirExterno';

/** La conversación vive fuera del panel: cerrarlo y reabrirlo no la pierde. */
export function useConversacionAgente() {
  const queryClient = useQueryClient();
  const sesion = useRef(sesionNueva());
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const turnosRef = useRef(turnos);
  turnosRef.current = turnos;
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const vigente = useRef(0);

  const enviar = useCallback(async (texto: string, confirmar?: string) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    haptics.seleccion();
    const propia = vigente.current;
    const id = `t-${Date.now()}`;
    const historial: Historial = turnosRef.current.slice(-6).flatMap((t) => [
      { rol: 'dueno' as const, texto: t.pedido },
      ...(t.respuesta ? [{ rol: 'agente' as const, texto: t.respuesta.texto }] : []),
    ]);
    setTurnos((prev) => [...prev, { id, pedido: texto }]);
    try {
      const respuesta = await preguntar(sesion.current, texto, historial, confirmar);
      if (propia !== vigente.current) return;
      setTurnos((prev) => prev.map((t) => (t.id === id ? { ...t, respuesta } : t)));
      if (confirmar) {
        // Lo confirmado pudo cambiar el catálogo que otras pantallas muestran.
        void queryClient.invalidateQueries();
        if (respuesta.whatsapp?.autoAbrir && respuesta.whatsapp.telefono) {
          abrirWhatsapp(respuesta.whatsapp.telefono, respuesta.whatsapp.texto);
        }
      }
    } finally {
      if (propia === vigente.current) {
        enCurso.current = false;
        setOcupado(false);
      }
    }
  }, [queryClient]);

  const avisar = useCallback((pedido: string, texto: string) => {
    setTurnos((prev) => [...prev, { id: `a-${Date.now()}`, pedido, respuesta: { texto } }]);
  }, []);

  const reiniciar = useCallback(() => {
    vigente.current += 1;
    enCurso.current = false;
    sesion.current = sesionNueva();
    setOcupado(false);
    setTurnos([]);
  }, []);

  return { turnos, ocupado, enviar, avisar, reiniciar };
}

export type ConversacionAgente = ReturnType<typeof useConversacionAgente>;
