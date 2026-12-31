import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useFocusEffect } from 'expo-router';
import { Bell, LogOut, MessageCircle, Percent, Store, Tag, Users } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { useSenalRed } from '@/hooks/useSenalRed';
import { showConfirm, showAlert } from '@/utils/platformAlert';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import {
  AvisoSinConexionV7,
  EncabezadoV7,
  EsqueletoFilasV7,
  EstadoV7,
  FilaV7,
  SeccionV7,
  v7Styles,
} from '@/components/v7/piezasV7';

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || 'T';
}

/** Ajustes del taller (diseño v7). Solo administrador: el mecánico no entra. */
export default function AjustesScreen() {
  const {
    esMecanicoEquipo,
    rolTaller,
    usuario,
    estadoProveedor,
    obtenerNombreProveedor,
    logout,
    isLoading,
    puede,
  } = useAuth();
  const enLinea = useSenalRed();
  const [cerrando, setCerrando] = useState(false);
  const [, setFoco] = useState(0);
  useFocusEffect(useCallback(() => { setFoco((n) => n + 1); }, []));

  const mecanico = esMecanicoEquipo || rolTaller === 'mecanico';
  const esDueno = rolTaller === 'mandante';
  const nombreTaller = obtenerNombreProveedor() || 'Tu taller';
  const nombrePersona = (`${usuario?.first_name ?? ''} ${usuario?.last_name ?? ''}`.trim())
    || (estadoProveedor as { miembro_nombre?: string } | null)?.miembro_nombre
    || nombreTaller;
  const rolTexto = rolTaller === 'supervisor' ? 'Supervisor' : 'Administrador';

  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/perfil');
  };

  const cerrarSesion = () => {
    showConfirm('Cerrar sesión', '¿Seguro que quieres salir?', {
      confirmText: 'Cerrar sesión',
      onConfirm: async () => {
        try {
          setCerrando(true);
          await logout();
          router.replace('/(auth)/login');
        } catch {
          showAlert('Error', 'No se pudo cerrar la sesión.');
        } finally {
          setCerrando(false);
        }
      },
    });
  };

  return (
    <SafeAreaView style={v7Styles.pantalla} edges={['top', 'left', 'right']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={v7Styles.contenido} showsVerticalScrollIndicator={false}>
        <EncabezadoV7 volver="Cuenta" onBack={volver} titulo="Ajustes" />
        <AvisoSinConexionV7 visible={enLinea === false} />
        {mecanico ? (
          <EstadoV7
            tipo="vacio"
            titulo="No tienes acceso a los ajustes"
            detalle="Los ajustes del taller los maneja el administrador."
            accion="Volver a Cuenta"
            onAccion={() => router.replace('/(tabs)/perfil')}
            testID="v7-ajustes-sin-acceso"
          />
        ) : isLoading ? (
          <EsqueletoFilasV7 grupos={[1, 2, 3, 1]} />
        ) : !estadoProveedor && enLinea === false ? (
          <EstadoV7 tipo="sin-conexion" titulo="Sin conexión" detalle="Vuelve a intentarlo cuando tengas conexión." />
        ) : !estadoProveedor ? (
          <EstadoV7 tipo="error" titulo="No pudimos cargar los ajustes" detalle="Inténtalo de nuevo." accion="Volver a Cuenta" onAccion={volver} />
        ) : (
          <>
            <Pressable
              onPress={esDueno ? () => router.push('/configuracion-perfil') : undefined}
              disabled={!esDueno}
              style={({ pressed }) => [s.perfil, pressed && { opacity: 0.7 }]}
              accessibilityRole={esDueno ? 'button' : undefined}
              accessibilityLabel={`${nombrePersona}, ${rolTexto}`}
              testID="v7-ajustes-perfil"
            >
              <View style={s.avatar}>
                <TextoMinimal peso="semi" size={16}>{iniciales(nombrePersona)}</TextoMinimal>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <TextoMinimal peso="semi" size={17} numberOfLines={1}>{nombrePersona}</TextoMinimal>
                <TextoMinimal size={14} color={MINIMAL.apagado} numberOfLines={1}>{rolTexto} · {nombreTaller}</TextoMinimal>
              </View>
            </Pressable>

            {esDueno || puede('horarios') || puede('mecanicos') ? (
            <SeccionV7 titulo="Taller">
              {esDueno || puede('horarios') ? (
              <FilaV7
                Icono={Store}
                titulo="Datos del taller"
                detalle="Contacto, dirección y horario"
                onPress={() => router.push((esDueno ? '/configuracion-perfil' : '/configuracion-horarios') as never)}
                ultima={!puede('mecanicos')}
                testID="v7-ajustes-datos"
              />
              ) : null}
              {puede('mecanicos') ? (
              <FilaV7
                Icono={Users}
                titulo="Equipo"
                detalle="Mecánicos e invitaciones"
                onPress={() => router.push('/gestion-equipo')}
                ultima
                testID="v7-ajustes-equipo"
              />
              ) : null}
            </SeccionV7>
            ) : null}

            <SeccionV7 titulo="Cotizaciones y mensajes">
              {puede('servicios') ? (
              <FilaV7
                Icono={Tag}
                titulo="Precios y servicios"
                detalle="Repuestos y mano de obra"
                onPress={() => router.push('/lista-precios' as never)}
                testID="v7-ajustes-precios"
              />
              ) : null}
              <FilaV7
                Icono={Percent}
                titulo="IVA y descuentos"
                detalle="IVA 19% incluido · sin descuento inicial"
                testID="v7-ajustes-iva"
              />
              {(
              <FilaV7
                Icono={MessageCircle}
                titulo="Mensajes de WhatsApp"
                detalle="Cotización, recordatorios, retiro y cobro"
                onPress={() => router.push('/configuracion-canales' as never)}
                ultima
                testID="v7-ajustes-whatsapp"
              />
              )}
            </SeccionV7>

            <SeccionV7 titulo="Preferencias">
              <FilaV7
                Icono={Bell}
                titulo="Notificaciones"
                detalle="Avisos del teléfono y horario de silencio"
                onPress={() => router.push('/preferencias-notificaciones' as never)}
                ultima
                testID="v7-ajustes-notificaciones"
              />
            </SeccionV7>

            <Pressable
              onPress={cerrarSesion}
              disabled={cerrando}
              style={({ pressed }) => [s.salir, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              accessibilityState={{ disabled: cerrando, busy: cerrando }}
              testID="v7-ajustes-cerrar-sesion"
            >
              <LogOut size={18} color={MINIMAL.tinta} strokeWidth={1.8} />
              <TextoMinimal peso="medio" size={16}>{cerrando ? 'Cerrando sesión…' : 'Cerrar sesión'}</TextoMinimal>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  perfil: {
    flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, padding: 16, marginBottom: 24,
    backgroundColor: MINIMAL.tarjeta, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: MINIMAL.borde,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#26262B', alignItems: 'center', justifyContent: 'center' },
  salir: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, marginTop: 4 },
});
