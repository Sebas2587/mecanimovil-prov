import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AgentePanel } from '@/components/agente-taller/AgentePanel';
import { useConversacionAgente } from '@/hooks/useConversacionAgente';
import { puedeUsarAgente } from '@/utils/permisosTaller';
import { haptics } from '@/utils/haptics';
import agenteIaService, {
  type AlertaProactivaItem,
  type ConciliarCotizacionPayload,
  type ConciliarCotizacionResponse,
} from '@/services/agenteIaService';

type Valor = {
  disponible: boolean;
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  alertasProactivas: AlertaProactivaItem[];
  alertasCount: number;
  refrescarAlertas: () => Promise<void>;
  descartarAlerta: (alertaId: string) => Promise<void>;
  conciliarCotizacion: (
    cotizacionId: number,
    alertaId: string,
    payload: ConciliarCotizacionPayload,
  ) => Promise<ConciliarCotizacionResponse>;
};

const Contexto = createContext<Valor>({
  disponible: true,
  abierto: false,
  abrir: () => router.push('/agente-taller' as never),
  cerrar: () => {},
  alertasProactivas: [],
  alertasCount: 0,
  refrescarAlertas: async () => {},
  descartarAlerta: async () => {},
  conciliarCotizacion: async (cotizacionId, _alertaId, payload) => ({
    ok: false,
    cotizacion_id: cotizacionId,
    accion: payload.accion,
  }),
});

export const useAgenteTaller = () => useContext(Contexto);

const ConversacionContext = createContext<ReturnType<typeof useConversacionAgente> | null>(null);

export function useConversacionCompartida() {
  const valor = useContext(ConversacionContext);
  if (!valor) throw new Error('Falta AgenteTallerProvider');
  return valor;
}

/**
 * El agente se abre encima de la pantalla actual, sin cambiar de ruta: al
 * cerrarlo quedan la misma pantalla, el mismo scroll y lo que se estaba escribiendo.
 */
export function AgenteTallerProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, rolTaller, usuario } = useAuth();
  const disponible = isAuthenticated && puedeUsarAgente(rolTaller);
  const [abierto, setAbierto] = useState(false);
  const [alertasProactivas, setAlertasProactivas] = useState<AlertaProactivaItem[]>([]);
  const ruta = usePathname();
  const conversacion = useConversacionAgente();
  const { reiniciar } = conversacion;

  const refrescarAlertas = useCallback(async () => {
    if (!disponible) {
      setAlertasProactivas([]);
      return;
    }
    try {
      const res = await agenteIaService.listarAlertasDueno();
      setAlertasProactivas(Array.isArray(res?.alertas) ? res.alertas : []);
    } catch {
      // Fallo silencioso de red no interrumpe la operación del taller.
    }
  }, [disponible]);

  const descartarAlerta = useCallback(async (alertaId: string) => {
    if (!alertaId) return;
    haptics.medio();
    setAlertasProactivas((prev) => prev.filter((a) => a.id !== alertaId));
    try {
      await agenteIaService.descartarAlertaDueno(alertaId);
    } catch {
      void refrescarAlertas();
    }
  }, [refrescarAlertas]);

  const conciliarCotizacion = useCallback(
    async (
      cotizacionId: number,
      alertaId: string,
      payload: ConciliarCotizacionPayload,
    ): Promise<ConciliarCotizacionResponse> => {
      const res = await agenteIaService.conciliarCotizacionDueno(cotizacionId, payload);
      if (res?.ok && !res.requiere_fecha_hora) {
        haptics.ligero();
        setAlertasProactivas((prev) => prev.filter((a) => a.id !== alertaId));
        void refrescarAlertas();
      }
      return res;
    },
    [refrescarAlertas],
  );

  const abrir = useCallback(() => {
    if (!disponible) return;
    haptics.ligero();
    setAbierto(true);
    void refrescarAlertas();
  }, [disponible, refrescarAlertas]);
  const cerrar = useCallback(() => setAbierto(false), []);

  // Cargar alertas proactivas al iniciar sesión o cambiar de cuenta.
  useEffect(() => {
    if (!disponible) {
      setAlertasProactivas([]);
      return;
    }
    void refrescarAlertas();
  }, [disponible, usuario?.id, rolTaller, refrescarAlertas]);

  // Seguir un enlace del agente (o cualquier navegación) deja ver el destino.
  useEffect(() => {
    setAbierto(false);
  }, [ruta]);

  // Otra cuenta u otro rol no hereda la conversación.
  useEffect(() => {
    setAbierto(false);
    reiniciar();
  }, [usuario?.id, rolTaller, reiniciar]);

  useEffect(() => {
    if (!abierto) return undefined;
    if (Platform.OS === 'web') {
      const tecla = (e: KeyboardEvent) => {
        if (e.key === 'Escape') cerrar();
      };
      window.addEventListener('keydown', tecla);
      return () => window.removeEventListener('keydown', tecla);
    }
    const atras = BackHandler.addEventListener('hardwareBackPress', () => {
      cerrar();
      return true;
    });
    return () => atras.remove();
  }, [abierto, cerrar]);

  const valor = useMemo(
    () => ({
      disponible,
      abierto,
      abrir,
      cerrar,
      alertasProactivas,
      alertasCount: alertasProactivas.length,
      refrescarAlertas,
      descartarAlerta,
      conciliarCotizacion,
    }),
    [disponible, abierto, abrir, cerrar, alertasProactivas, refrescarAlertas, descartarAlerta, conciliarCotizacion],
  );

  return (
    <Contexto.Provider value={valor}>
      <ConversacionContext.Provider value={conversacion}>
        <View style={s.base}>
          {children}
          {abierto && disponible ? (
            <View style={s.encima} accessibilityViewIsModal testID="agente-overlay">
              <AgentePanel onCerrar={cerrar} />
            </View>
          ) : null}
        </View>
      </ConversacionContext.Provider>
    </Contexto.Provider>
  );
}

const s = StyleSheet.create({
  base: { flex: 1 },
  encima: { ...StyleSheet.absoluteFill, zIndex: 1000, elevation: 24 },
});
