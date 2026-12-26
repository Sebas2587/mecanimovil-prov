import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AgentePanel } from '@/components/agente-taller/AgentePanel';
import { useConversacionAgente } from '@/hooks/useConversacionAgente';
import { puedeUsarAgente } from '@/utils/permisosTaller';
import { haptics } from '@/utils/haptics';

type Valor = {
  disponible: boolean;
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
};

const Contexto = createContext<Valor>({
  disponible: true,
  abierto: false,
  abrir: () => router.push('/agente-taller' as never),
  cerrar: () => {},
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
  const ruta = usePathname();
  const conversacion = useConversacionAgente();
  const { reiniciar } = conversacion;

  const abrir = useCallback(() => {
    if (!disponible) return;
    haptics.ligero();
    setAbierto(true);
  }, [disponible]);
  const cerrar = useCallback(() => setAbierto(false), []);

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

  const valor = useMemo(() => ({ disponible, abierto, abrir, cerrar }), [disponible, abierto, abrir, cerrar]);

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
