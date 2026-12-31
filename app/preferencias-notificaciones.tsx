import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useFocusEffect } from 'expo-router';
import { Bell, Lock, Moon } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useSenalRed } from '@/hooks/useSenalRed';
import { useCargaVisible } from '@/components/estados/carga';
import { AvisoTardando } from '@/components/estados/AvisoTardando';
import { useAvisoBreve } from '@/components/estados/avisos';
import { esErrorDeRed } from '@/utils/errorDeRed';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import {
  AvisoSinConexionV7,
  EncabezadoV7,
  EsqueletoFilasV7,
  EstadoV7,
  FilaV7,
  InterruptorV7,
  SeccionV7,
  v7Styles,
} from '@/components/v7/piezasV7';
import { HojaHorarioSilencio } from '@/components/v7/HojaHorarioSilencio';
import {
  guardarPreferenciasAvisos,
  obtenerPreferenciasAvisos,
  type CambiosPreferencias,
  type PreferenciasAvisos,
} from '@/services/notificacionesV7Service';
import notificationService from '@/services/push/notificationService';
import { subscribeWebPush } from '@/services/push/webPushService';

type Clave = keyof CambiosPreferencias;

/** Preferencias personales de notificaciones (diseño v7). Se guardan solas. */
export default function PreferenciasNotificacionesScreen() {
  const { esMecanicoEquipo, rolTaller } = useAuth();
  const [falloDeRed, setFalloDeRed] = useState(false);
  const senal = useSenalRed();
  const enLinea = senal === false || falloDeRed ? false : senal;
  const [prefs, setPrefs] = useState<PreferenciasAvisos | null>(null);
  const [cargandoReal, setCargando] = useState(true);
  const carga = useCargaVisible(cargandoReal);
  const cargando = carga.visible;
  const [error, setError] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const { mostrar: mostrarAvisoBreve } = useAvisoBreve();
  const [permisoNegado, setPermisoNegado] = useState(false);
  const [hoja, setHoja] = useState(false);
  const cola = useRef<Promise<unknown>>(Promise.resolve());

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(false);
    setFalloDeRed(false);
    try {
      setPrefs(await obtenerPreferenciasAvisos());
    } catch (e) {
      setError(true);
      setFalloDeRed(esErrorDeRed(e));
    } finally {
      setCargando(false);
    }
  }, []);
  useFocusEffect(useCallback(() => { void cargar(); }, [cargar]));

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4000);
    return () => clearTimeout(t);
  }, [aviso]);

  const guardar = (cambios: CambiosPreferencias) => {
    if (!prefs) return;
    const previo = prefs;
    setPrefs({ ...prefs, ...cambios });
    cola.current = cola.current.then(async () => {
      try {
        const guardado = await guardarPreferenciasAvisos(cambios);
        setPrefs((actual) => (actual ? { ...actual, ...guardado } : guardado));
        // Confirmación simple de 4 s (estados v7).
        mostrarAvisoBreve({ texto: 'Guardado' });
      } catch {
        setPrefs(previo);
        setAviso(enLinea === false ? 'Sin conexión. No se guardó el cambio.' : 'No pudimos guardar el cambio. Inténtalo de nuevo.');
      }
    });
  };

  const cambiar = (clave: Clave) => (valor: boolean) => guardar({ [clave]: valor } as CambiosPreferencias);

  /** Permiso de notificaciones pedido en contexto: solo al activar los avisos del teléfono. */
  const cambiarAvisosTelefono = async (valor: boolean) => {
    if (valor) {
      try {
        const ok = Platform.OS === 'web'
          ? await subscribeWebPush()
          : await notificationService.requestPermissions();
        setPermisoNegado(!ok);
      } catch {
        setPermisoNegado(true);
      }
    }
    guardar({ push_operativo: valor });
  };

  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace(esMecanicoEquipo ? '/(tabs)/perfil' : '/ajustes');
  };

  const mecanico = rolTaller === 'mecanico' || esMecanicoEquipo;

  const interruptor = (clave: Clave, label: string) => (
    <InterruptorV7
      valor={Boolean(prefs?.[clave])}
      onChange={clave === 'push_operativo' ? (v) => void cambiarAvisosTelefono(v) : cambiar(clave)}
      label={label}
      testID={`v7-pref-${clave}`}
    />
  );

  return (
    <SafeAreaView style={v7Styles.pantalla} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={v7Styles.contenido} showsVerticalScrollIndicator={false}>
        <EncabezadoV7 volver={mecanico ? 'Cuenta' : 'Ajustes'} onBack={volver} titulo="Notificaciones" />
        <AvisoSinConexionV7 visible={enLinea === false} />
        {cargando ? (
          <>
          <EsqueletoFilasV7 grupos={[1, 5, 2]} />
          <AvisoTardando visible={carga.tarde} onReintentar={() => void cargar()} />
          </>
        ) : cargandoReal ? null : error || !prefs ? (
          <EstadoV7
            tipo={enLinea === false ? 'sin-conexion' : 'error'}
            titulo={enLinea === false ? 'Sin conexión' : 'No pudimos cargar tus preferencias'}
            detalle="Inténtalo de nuevo en unos segundos."
            accion="Reintentar"
            onAccion={() => void cargar()}
          />
        ) : (
          <>
            <SeccionV7>
              <FilaV7
                Icono={Bell}
                titulo="Avisos en el teléfono"
                detalle="Incluso con la app cerrada"
                derecha={interruptor('push_operativo', 'Avisos en el teléfono')}
                ultima
                testID="v7-fila-push"
              />
            </SeccionV7>
            {permisoNegado && prefs.push_operativo ? (
              <TextoMinimal size={14} color={MINIMAL.apagado} style={s.nota} testID="v7-permiso-negado">
                Las notificaciones están bloqueadas en este dispositivo. Actívalas desde los ajustes del navegador o del teléfono.
              </TextoMinimal>
            ) : null}

            <SeccionV7 titulo="Avísame cuando">
              {mecanico ? (
                <>
                  <FilaV7 titulo="Me asignan un trabajo" derecha={interruptor('aviso_trabajo_asignado', 'Me asignan un trabajo')} />
                  <FilaV7
                    titulo="Aprueban o rechazan un extra"
                    detalle="En tus órdenes"
                    derecha={interruptor('aviso_trabajo_extra', 'Aprueban o rechazan un extra')}
                    ultima
                  />
                </>
              ) : (
                <>
                  <FilaV7 titulo="El cliente abre el enlace" derecha={interruptor('aviso_enlace_abierto', 'El cliente abre el enlace')} />
                  <FilaV7
                    titulo="Aprueba o rechaza"
                    detalle="Incluye aprobaciones parciales"
                    derecha={interruptor('aviso_aprobacion', 'Aprueba o rechaza')}
                  />
                  <FilaV7 titulo="Pide una hora" derecha={interruptor('aviso_solicitud_hora', 'Pide una hora')} />
                  <FilaV7 titulo="Aprueba un trabajo extra" derecha={interruptor('aviso_trabajo_extra', 'Aprueba un trabajo extra')} />
                  <FilaV7 titulo="Recibe un pago" derecha={interruptor('aviso_pago', 'Recibe un pago')} ultima />
                </>
              )}
            </SeccionV7>

            <SeccionV7 titulo="Silencio y privacidad">
              <FilaV7
                Icono={Moon}
                titulo="Horario de silencio"
                detalle={`Todos los días · ${prefs.silencio_desde} a ${prefs.silencio_hasta}`}
                onPress={() => setHoja(true)}
                derecha={
                  <View style={s.derechaSilencio}>
                    <InterruptorV7
                      valor={prefs.silencio_activo}
                      onChange={cambiar('silencio_activo')}
                      label="Horario de silencio"
                      testID="v7-pref-silencio_activo"
                    />
                  </View>
                }
                testID="v7-fila-silencio"
              />
              <FilaV7
                Icono={Lock}
                titulo="Ocultar en pantalla bloqueada"
                detalle="Oculta nombres, patentes y montos"
                derecha={interruptor('ocultar_bloqueada', 'Ocultar en pantalla bloqueada')}
                ultima
              />
            </SeccionV7>

            <TextoMinimal size={14} color={MINIMAL.apagado} style={s.nota}>
              Los cambios se guardan solos. Aunque silencies un aviso, queda en el centro de notificaciones.
            </TextoMinimal>
          </>
        )}
      </ScrollView>
      {aviso ? (
        <View style={s.aviso} accessibilityLiveRegion="polite" testID="v7-aviso-guardado">
          <TextoMinimal size={14}>{aviso}</TextoMinimal>
        </View>
      ) : null}
      {prefs ? (
        <HojaHorarioSilencio
          visible={hoja}
          desde={prefs.silencio_desde}
          hasta={prefs.silencio_hasta}
          onCerrar={() => setHoja(false)}
          onGuardar={(desde, hasta) => {
            setHoja(false);
            guardar({ silencio_desde: desde, silencio_hasta: hasta, silencio_activo: true });
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  nota: { marginTop: -8, marginBottom: 16, marginHorizontal: 4 },
  derechaSilencio: { marginLeft: 8 },
  aviso: {
    position: 'absolute', left: 20, right: 20, bottom: 24, padding: 14, borderRadius: 16,
    backgroundColor: '#1F1F23', borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde,
  },
});
