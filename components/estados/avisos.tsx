import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

export const AVISO_SIMPLE_MS = 4000;
export const AVISO_DESHACER_MS = 5000;

export type AvisoBreve = {
  id: number;
  texto: string;
  deshacer?: { etiqueta?: string; onDeshacer: () => void };
  /** Al cerrarse sin deshacer (tiempo o reemplazo). */
  alVencer?: () => void;
  duracionMs?: number;
};

type Ctx = {
  mostrar: (a: Omit<AvisoBreve, 'id'>) => number;
  cerrar: (id?: number) => void;
  actual: AvisoBreve | null;
};

const AvisoCtx = createContext<Ctx | null>(null);

export function AvisosProvider({ children, desplazamientoInferior = 0 }: { children: React.ReactNode; desplazamientoInferior?: number }) {
  const [actual, setActual] = useState<AvisoBreve | null>(null);
  const actualRef = useRef<AvisoBreve | null>(null);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restante = useRef(AVISO_SIMPLE_MS);
  const inicio = useRef(0);
  const pausado = useRef(false);
  const [lector, setLector] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled?.().then((v) => setLector(Boolean(v))).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('screenReaderChanged', (v: boolean) => setLector(Boolean(v)));
    return () => sub?.remove?.();
  }, []);

  const limpiar = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };

  const terminar = useCallback((vencio: boolean) => {
    limpiar();
    const previo = actualRef.current;
    actualRef.current = null;
    setActual(null);
    if (vencio) previo?.alVencer?.();
  }, []);

  const programar = useCallback((ms: number) => {
    limpiar();
    restante.current = ms;
    inicio.current = Date.now();
    if (lector || pausado.current) return;
    timer.current = setTimeout(() => terminar(true), ms);
  }, [lector, terminar]);

  const mostrar = useCallback((a: Omit<AvisoBreve, 'id'>) => {
    const previo = actualRef.current;
    if (previo) previo.alVencer?.();
    const id = ++seq.current;
    const nuevo = { ...a, id };
    actualRef.current = nuevo;
    setActual(nuevo);
    pausado.current = false;
    programar(a.duracionMs ?? (a.deshacer ? AVISO_DESHACER_MS : AVISO_SIMPLE_MS));
    AccessibilityInfo.announceForAccessibility?.(a.texto + (a.deshacer ? '. ' + (a.deshacer.etiqueta ?? 'Deshacer') : ''));
    return id;
  }, [programar]);

  const cerrar = useCallback((id?: number) => {
    if (id !== undefined && actualRef.current?.id !== id) return;
    terminar(true);
  }, [terminar]);

  const pausar = () => {
    if (!timer.current) { pausado.current = true; return; }
    limpiar();
    pausado.current = true;
    restante.current = Math.max(800, restante.current - (Date.now() - inicio.current));
  };
  const reanudar = () => {
    if (!pausado.current) return;
    pausado.current = false;
    if (!lector && actualRef.current) programar(restante.current);
  };

  const valor = useMemo(() => ({ mostrar, cerrar, actual }), [mostrar, cerrar, actual]);

  return (
    <AvisoCtx.Provider value={valor}>
      {children}
      {actual ? (
        <View pointerEvents="box-none" style={[s.capa, { bottom: insets.bottom + 12 + desplazamientoInferior }]}>
          <Pressable
            onPressIn={pausar}
            onPressOut={reanudar}
            onHoverIn={pausar}
            onHoverOut={reanudar}
            style={s.aviso}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            testID="aviso-breve"
          >
            <TextoMinimal size={15} style={s.texto}>{actual.texto}</TextoMinimal>
            {actual.deshacer ? (
              <Pressable
                onPress={() => {
                  const d = actualRef.current?.deshacer;
                  terminar(false);
                  d?.onDeshacer();
                }}
                onFocus={pausar}
                onBlur={reanudar}
                style={s.accion}
                accessibilityRole="button"
                accessibilityLabel={actual.deshacer.etiqueta ?? 'Deshacer'}
                testID="aviso-deshacer"
              >
                <TextoMinimal peso="semi" size={15} color={MINIMAL.tinta}>{actual.deshacer.etiqueta ?? 'Deshacer'}</TextoMinimal>
              </Pressable>
            ) : lector ? (
              <Pressable onPress={() => terminar(true)} style={s.accion} accessibilityRole="button" accessibilityLabel="Cerrar aviso">
                <TextoMinimal peso="semi" size={15} color={MINIMAL.tinta}>Cerrar</TextoMinimal>
              </Pressable>
            ) : null}
          </Pressable>
        </View>
      ) : null}
    </AvisoCtx.Provider>
  );
}

export function useAvisoBreve(): Ctx {
  const ctx = useContext(AvisoCtx);
  if (!ctx) throw new Error('useAvisoBreve necesita AvisosProvider');
  return ctx;
}

const s = StyleSheet.create({
  capa: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  aviso: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingLeft: 16, paddingRight: 8, paddingVertical: 6,
    borderRadius: 16, backgroundColor: MINIMAL.elevado, borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.bordeChip,
    width: '100%', maxWidth: 520,
  },
  texto: { flex: 1, color: MINIMAL.tinta },
  accion: { minHeight: 44, minWidth: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
});
