import { useCallback, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import agenteIaService from '@/services/agenteIaService';
import { cargarHilo, preguntar, sesionNueva, type Historial } from '@/services/agenteTallerService';
import type { ProgresoAgenteVivo, Turno } from '@/utils/agenteTaller/tipos';
import { haptics } from '@/utils/haptics';
import { abrirWhatsapp } from '@/utils/agenteTaller/abrirExterno';

const FASES_FALLBACK_COTIZACION = [
  'Analizando solicitud y datos del vehículo',
  'Revisando ofertas e historial del taller',
  'Cotizando repuestos y verificando totales',
  'Armando respuesta estructurada',
];

function crearProgresoInicial(runId: string, confirmar?: string): ProgresoAgenteVivo {
  const primera = confirmar
    ? 'Guardando y verificando cambios en base de datos'
    : 'Analizando tu solicitud';
  return {
    run_id: runId,
    estado: 'en_curso',
    fase_actual: primera,
    pasos: [{ id: 'inicio', texto: primera, estado: 'ahora' }],
    porcentaje: 14,
  };
}

/** La conversación vive fuera del panel: cerrarlo y reabrirlo no la pierde. */
export function useConversacionAgente() {
  const queryClient = useQueryClient();
  const sesion = useRef(sesionNueva());
  const [hiloId, setHiloId] = useState<number | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const turnosRef = useRef(turnos);
  turnosRef.current = turnos;
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const vigente = useRef(0);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const detenerPolling = useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  }, []);

  const enviar = useCallback(async (texto: string, confirmar?: string) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    haptics.seleccion();
    const propia = vigente.current;
    const id = `t-${Date.now()}`;
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const historial: Historial = turnosRef.current.slice(-6).flatMap((t) => [
      { rol: 'dueno' as const, texto: t.pedido },
      ...(t.respuesta ? [{ rol: 'agente' as const, texto: t.respuesta.texto }] : []),
    ]);
    const progresoInicial = crearProgresoInicial(runId, confirmar);
    setTurnos((prev) => [...prev, { id, pedido: texto, progresoVivo: progresoInicial }]);

    let ticks = 0;
    let recibioServidor = false;
    detenerPolling();
    pollTimer.current = setInterval(() => {
      ticks += 1;
      void agenteIaService
        .obtenerProgresoDueno(runId)
        .then((remoto) => {
          if (propia !== vigente.current) return;
          if (remoto && (remoto.pasos?.length > 0 || remoto.estado === 'en_curso' || remoto.estado === 'completado')) {
            recibioServidor = true;
            setTurnos((prev) =>
              prev.map((t) => (t.id === id && !t.respuesta ? { ...t, progresoVivo: remoto } : t)),
            );
          } else if (!recibioServidor && !confirmar) {
            const idx = Math.min(Math.floor(ticks / 3), FASES_FALLBACK_COTIZACION.length - 1);
            const fase = FASES_FALLBACK_COTIZACION[idx];
            const pasos = FASES_FALLBACK_COTIZACION.slice(0, idx + 1).map((f, i) => ({
              id: `fb-${i}`,
              texto: f,
              estado: (i < idx ? 'hecho' : 'ahora') as 'hecho' | 'ahora',
            }));
            setTurnos((prev) =>
              prev.map((t) =>
                t.id === id && !t.respuesta
                  ? {
                      ...t,
                      progresoVivo: {
                        run_id: runId,
                        estado: 'en_curso',
                        fase_actual: fase,
                        pasos,
                        porcentaje: Math.min(88, 18 + idx * 22),
                      },
                    }
                  : t,
              ),
            );
          }
        })
        .catch(() => {
          // Polling silencioso: si falla una lectura, mantenemos el último estado vivo.
        });
    }, 900);

    try {
      const respuesta = await preguntar(sesion.current, texto, historial, confirmar, runId);
      if (propia !== vigente.current) return;
      if (sesion.current.hiloId !== hiloId) {
        setHiloId(sesion.current.hiloId);
      }
      setTurnos((prev) =>
        prev.map((t) => (t.id === id ? { ...t, progresoVivo: undefined, respuesta } : t)),
      );
      if (confirmar || respuesta.comprobante || respuesta.cotizacion?.verificado_en_bd) {
        void queryClient.invalidateQueries();
        if (respuesta.whatsapp?.autoAbrir && respuesta.whatsapp.telefono) {
          abrirWhatsapp(respuesta.whatsapp.telefono, respuesta.whatsapp.texto);
        }
      }
    } finally {
      detenerPolling();
      if (propia === vigente.current) {
        enCurso.current = false;
        setOcupado(false);
      }
    }
  }, [detenerPolling, hiloId, queryClient]);

  const abrirHilo = useCallback(async (id: number) => {
    detenerPolling();
    vigente.current += 1;
    const propia = vigente.current;
    enCurso.current = true;
    setOcupado(true);
    try {
      const cargados = await cargarHilo(sesion.current, id);
      if (propia !== vigente.current) return;
      setHiloId(id);
      setTurnos(cargados);
    } finally {
      if (propia === vigente.current) {
        enCurso.current = false;
        setOcupado(false);
      }
    }
  }, [detenerPolling]);

  const avisar = useCallback((pedido: string, texto: string) => {
    setTurnos((prev) => [...prev, { id: `a-${Date.now()}`, pedido, respuesta: { texto } }]);
  }, []);

  const reiniciar = useCallback(() => {
    detenerPolling();
    vigente.current += 1;
    enCurso.current = false;
    sesion.current = sesionNueva();
    setHiloId(null);
    setOcupado(false);
    setTurnos([]);
  }, [detenerPolling]);

  return { turnos, hiloId, ocupado, enviar, abrirHilo, avisar, reiniciar };
}

export type ConversacionAgente = ReturnType<typeof useConversacionAgente>;
