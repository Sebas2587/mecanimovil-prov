import { Tabs, usePathname } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, View, Text, StyleSheet, Pressable, useWindowDimensions } from 'react-native';
import { ClipboardList, ArrowRight, FileText, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useAlerts } from '@/context/AlertsContext';
import { useRadarOportunidades } from '@/context/RadarOportunidadesContext';
import websocketService from '@/app/services/websocketService';
import connectionService from '@/services/connectionService';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/app/design-system/tokens/colors';
import { platformShadow } from '@/app/design-system/tokens';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import { useLegalConsentGate } from '@/hooks/useLegalConsentGate';
import LegalConsentModal from '@/components/legal/LegalConsentModal';
import { guardarPantalla } from '@/components/auth/GuardaRol';
import { HapticTab } from '@/components/HapticTab';
import { FondoBarraInferior } from '@/components/navigation/FondoBarraInferior';
import MenuTabIcon from '@/components/navigation/MenuTabIcon';
import { TallerShellContext } from '@/components/navigation/TallerShellContext';
import { ocultarFlotantesEnRuta } from '@/components/navigation/rutasSinFlotantes';
import { AgendaTabIcon, NuevaCotizacionFlotante, TallerChrome } from '@/components/navigation/TallerChrome';
import { useAgenteBorradoresPendientesQuery } from '@/hooks/useAgenteIaQueries';
import { usePipelineComercialQuery } from '@/hooks/usePipelineComercialQuery';
import { pasoDeCaso } from '@/utils/pasoComercial';
import { CotizacionLibreModal } from '@/components/chats/CotizacionLibreModal';
import { useInvalidateCotizacionesCanalTaller } from '@/hooks/useCotizacionesCanalTallerQuery';
import logger from '@/utils/logger';
import { MINIMAL } from '@/components/minimal/tokens';
import { esPantallaPrincipalV7, etiquetaPestanaV7, muestraNuevaCotizacionV7, pestanaVisibleV7 } from '@/utils/navegacionV7';
import { ChevronLeft } from 'lucide-react-native';
import { Wrench } from 'lucide-react-native';

const C = COLORS;

/**
 * Dueño: Hoy, Cotizaciones, Clientes y Agenda.
 * Escritorio web: esa barra va arriba. Teléfono y app nativa: abajo.
 * Mensajes, Servicios y Menú siguen a un toque en el cromado.
 * Mecánico: Hoy, Servicios y Menú, siempre abajo.
 */
export default function TabLayout() {
  const { isAuthenticated, isLoading, esMecanicoEquipo, estadoProveedor, obtenerNombreProveedor, rolTaller } = useAuth();
  const { width } = useWindowDimensions();
  const rutaActual = usePathname();
  /** Bloque 1 minimalista: barra inferior oscura solo en la lista de cotizaciones. */
  const barraOscura = rutaActual === '/cotizaciones' || rutaActual === '/' || rutaActual === '/index' || rutaActual === '/perfil' || rutaActual === '/historial-cotizaciones';
  const visibleV7 = (pestana: Parameters<typeof pestanaVisibleV7>[1]) => pestanaVisibleV7(rolTaller, pestana);
  const volverDesdeSecundaria = () => {
    if (router.canGoBack()) router.back();
    else router.replace((esMecanicoEquipo ? '/' : '/cotizaciones') as never);
  };
  const escritorio = Platform.OS === 'web' && width >= 1024 && !esMecanicoEquipo;
  /** v7: Clientes, Agenda, Servicios y Mensajes son secundarias: sin barra inferior y con flecha atrás. */
  const pantallaSecundariaV7 = !escritorio && !esPantallaPrincipalV7(rutaActual) && !rutaActual.startsWith('/historial-cotizaciones');
  const cuentaAprobada = estadoProveedor?.estado_verificacion === 'aprobado';
  const { needsConsent, clearNeedsConsent } = useLegalConsentGate(isAuthenticated);
  const { radarOportunidadesActivo, radarPreferenciaCargada } = useRadarOportunidades();
  const insets = useSafeAreaInsets();
  const pipeline = usePipelineComercialQuery(
    { limite: 100, fetchAllEstados: true },
    { enabled: cuentaAprobada && !esMecanicoEquipo },
  );
  const borradores = useAgenteBorradoresPendientesQuery(cuentaAprobada && escritorio);
  const porAgendar = useMemo(
    () => (pipeline.data?.results ?? []).filter((row) => pasoDeCaso(row) === 'por_agendar').length,
    [pipeline.data?.results],
  );
  const [nuevaCotizacionAbierta, setNuevaCotizacionAbierta] = useState(false);
  const [reservaLista, setReservaLista] = useState(0);
  const invalidarCotizaciones = useInvalidateCotizacionesCanalTaller();
  const abrirNuevaCotizacion = useCallback(() => setNuevaCotizacionAbierta(true), []);
  const fijarReservaLista = useCallback((alto: number) => {
    setReservaLista((prev) => (prev === alto ? prev : alto));
  }, []);
  const sinFlotantes = ocultarFlotantesEnRuta(rutaActual);
  const shell = useMemo(
    () => ({
      ocupaTope: !esMecanicoEquipo && escritorio,
      accionFlotante: !escritorio && !esMecanicoEquipo && !sinFlotantes && muestraNuevaCotizacionV7(rutaActual),
      reservaLista: sinFlotantes ? 0 : reservaLista,
      fijarReservaLista,
      abrirNuevaCotizacion,
    }),
    [esMecanicoEquipo, escritorio, abrirNuevaCotizacion, reservaLista, fijarReservaLista, sinFlotantes, rutaActual],
  );

  useEffect(() => {
    websocketService.setMecanicoEquipoSession(Boolean(esMecanicoEquipo));
    websocketService.setTallerTabsSession(Boolean(isAuthenticated && !isLoading));
  }, [esMecanicoEquipo, isAuthenticated, isLoading]);

  useEffect(() => {
    if (__DEV__) {
      logger.log('🏠 TabLayout - Monitoreando autenticación:', { isAuthenticated, isLoading });
    }

    if (!isLoading && !isAuthenticated) {
      if (__DEV__) {
        logger.log('🚪 TabLayout - Usuario no autenticado, navegando al login');
      }
      websocketService.disconnect({ force: true });
      connectionService.stopConnectionMonitoring();
      router.replace('/(auth)/login');
    }

    if (!isLoading && isAuthenticated && radarPreferenciaCargada) {
      const mantenerWs =
        radarOportunidadesActivo || esMecanicoEquipo || websocketService.isTallerTabsSessionActive();
      if (mantenerWs) {
        if (__DEV__) {
          logger.log('🔗 TabLayout - WebSocket activo', {
            radar: radarOportunidadesActivo,
            mecanico: esMecanicoEquipo,
            tallerTabs: websocketService.isTallerTabsSessionActive(),
          });
        }
        void websocketService.connect({ force: esMecanicoEquipo });
        if (radarOportunidadesActivo) {
          connectionService.startConnectionMonitoring();
        } else {
          connectionService.stopConnectionMonitoring();
        }
      } else {
        if (__DEV__) {
          logger.log('⏸️ TabLayout - Sin sesión comercial activa: WebSocket apagado');
        }
        if (!websocketService.isChatSessionActive()) {
          websocketService.disconnect();
        }
        connectionService.stopConnectionMonitoring();
      }
    }
  }, [isAuthenticated, isLoading, radarOportunidadesActivo, radarPreferenciaCargada, esMecanicoEquipo]);

  useEffect(() => {
    return () => {
      if (__DEV__) {
        logger.log('🧹 TabLayout - Desmontando, desconectando WebSocket y monitoreo de conexión');
      }
      websocketService.disconnect({ force: true });
      connectionService.stopConnectionMonitoring();
    };
  }, []);

  const tabH = Platform.OS === 'ios' ? 84 : 64;
  const barraInferior = escritorio ? 0 : tabH + insets.bottom;
  /** Seleccionado = magenta Tinder; inactivo = muted Airbnb Hosts. */
  const activeTint = C.tab.selectedText;
  const inactiveTint = C.tab.unselected;

  return (
    <TallerShellContext.Provider value={shell}>
    <View style={[shellStyles.frame, escritorio && shellStyles.fila, barraOscura && { backgroundColor: MINIMAL.fondo }]}>
    {!esMecanicoEquipo && escritorio ? (
      <TallerChrome
        nombre={obtenerNombreProveedor()}
        porAgendar={porAgendar}
        variante={escritorio ? 'lateral' : 'marca'}
        porRevisar={borradores.data?.count ?? 0}
      />
    ) : null}
    <View style={[shellStyles.escena, barraOscura && { backgroundColor: MINIMAL.fondo }]}>
    {pantallaSecundariaV7 ? (
      <View style={[shellStyles.volverBarra, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={volverDesdeSecundaria}
          style={shellStyles.volverBoton}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          testID="v7-volver-secundaria"
        >
          <ChevronLeft size={22} color={MINIMAL.tintaSuave} strokeWidth={1.8} />
          <Text style={shellStyles.volverTexto}>Volver</Text>
        </Pressable>
      </View>
    ) : null}
    <Tabs
      screenLayout={guardarPantalla}
      tabBar={escritorio || pantallaSecundariaV7 ? () => null : undefined}
      screenOptions={{
        tabBarActiveTintColor: barraOscura ? MINIMAL.tinta : activeTint,
        tabBarInactiveTintColor: barraOscura ? MINIMAL.apagado : inactiveTint,
        headerShown: false,
        tabBarBackground: () => (barraOscura ? <View style={[StyleSheet.absoluteFill, { backgroundColor: MINIMAL.fondo }]} /> : <FondoBarraInferior />),
        // Las pestañas con `href: null` reemplazan este botón por el suyo.
        tabBarButton: Platform.OS === 'web' ? undefined : (props) => <HapticTab {...props} />,
        tabBarStyle: escritorio
          ? { display: 'none', height: 0 }
          : {
            backgroundColor: 'transparent',
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: barraOscura ? MINIMAL.borde : C.border.light,
            height: tabH + insets.bottom,
            paddingBottom: insets.bottom,
            paddingTop: 4,
            ...platformShadow({
              shadowColor: C.text.primary,
              shadowOffset: { width: 0, height: -2 },
              shadowOpacity: Platform.OS === 'ios' ? 0.04 : 0.06,
              shadowRadius: 8,
              elevation: Platform.OS === 'android' ? 0 : 8,
            }),
          },
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: TYPOGRAPHY.fontFamily.sansMedium,
          lineHeight: 14,
          marginTop: 0,
        },
        tabBarIconStyle: {
          marginBottom: 0,
        },
        tabBarItemStyle: {
          paddingVertical: 0,
        },
      }}
    >
      <Tabs.Screen
        name="cotizaciones"
        options={{
          title: 'Cotizaciones',
          tabBarLabel: etiquetaPestanaV7(rolTaller, 'cotizaciones', 'Cotizar'),
          href: visibleV7('cotizaciones') ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <FileText size={22} color={color} strokeWidth={focused ? 2 : 1.75} />
          ),
        }}
      />

      <Tabs.Screen
        name="index"
        options={{
          title: etiquetaPestanaV7(rolTaller, 'index', 'Hoy'),
          href: visibleV7('index') ? undefined : null,
          tabBarIcon: ({ color, focused }) => (
            <Wrench size={22} color={color} strokeWidth={focused ? 2 : 1.75} />
          ),
        }}
      />

      <Tabs.Screen
        name="bandeja"
        options={{
          title: 'Clientes',
          href: null,
          tabBarIcon: ({ color, focused }) => (
            <Users size={22} color={color} strokeWidth={focused ? 2 : 1.75} />
          ),
        }}
      />

      <Tabs.Screen
        name="calendario"
        options={{
          title: 'Agenda',
          href: null,
          tabBarIcon: ({ color, focused }) => (
            <AgendaTabIcon color={color} focused={focused} conteo={porAgendar} />
          ),
        }}
      />

      <Tabs.Screen
        name="ordenes"
        options={{
          title: 'Servicios',
          href: null,
          tabBarIcon: ({ color, focused }) => (
            <ClipboardList size={22} color={color} strokeWidth={focused ? 2 : 1.75} />
          ),
        }}
      />

      <Tabs.Screen
        name="chats"
        options={{
          title: 'Mensajes',
          href: null,
        }}
      />

      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Cuenta',
          tabBarIcon: ({ focused }) => <MenuTabIcon focused={focused} oscuro={barraOscura} />,
        }}
      />

      <Tabs.Screen name="checklist-demo" options={{ href: null }} />
    </Tabs>
    </View>
    {shell.accionFlotante ? (
      <NuevaCotizacionFlotante bottom={barraInferior} />
    ) : null}
    <PlanUpdateEdge bottom={barraInferior + shell.reservaLista} />
    {needsConsent ? (
      <LegalConsentModal visible={needsConsent} onAccepted={clearNeedsConsent} />
    ) : null}
    {!esMecanicoEquipo ? (
      <CotizacionLibreModal
        visible={nuevaCotizacionAbierta}
        pasoPatenteMinimal
        onClose={() => setNuevaCotizacionAbierta(false)}
        onEnviada={() => {
          setNuevaCotizacionAbierta(false);
          invalidarCotizaciones();
        }}
      />
    ) : null}
    </View>
    </TallerShellContext.Provider>
  );
}

/** Pastilla pegada al borde superior de la barra, solo sin plan activo. */
function PlanUpdateEdge({ bottom }: { bottom: number }) {
  const { esMecanicoEquipo } = useAuth();
  const { saludSuscripcion } = useAlerts();
  if (esMecanicoEquipo || saludSuscripcion?.estado_salud !== 'sin_suscripcion') return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Activar un plan"
      onPress={() => router.push('/creditos')}
      style={[edgeStyles.wrap, { bottom }]}
    >
      <View style={edgeStyles.pill}>
        <Text style={edgeStyles.copy} numberOfLines={2}>
          Activa un plan y recibe créditos cada mes
        </Text>
        <View style={edgeStyles.chip}>
          <Text style={edgeStyles.chipText}>Activar</Text>
          <ArrowRight size={12} color={C.institutional.onPrimary} strokeWidth={1.75} />
        </View>
      </View>
    </Pressable>
  );
}

const edgeStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 40,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: C.brand.magenta,
    borderRadius: 999,
    backgroundColor: C.background.paper,
    paddingVertical: 4,
    paddingLeft: 14,
    paddingRight: 4,
    ...platformShadow({
      shadowColor: C.text.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 8,
      elevation: 6,
    }),
  },
  copy: {
    flexShrink: 1,
    color: C.brand.magenta,
    fontSize: 13,
    fontFamily: TYPOGRAPHY.fontFamily.sansMedium,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: C.brand.magenta,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipText: {
    color: C.institutional.onPrimary,
    fontSize: 13,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
  },
});

const shellStyles = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: C.institutional.canvas,
  },
  fila: {
    flexDirection: 'row',
  },
  escena: {
    minWidth: 0,
    flex: 1,
  },
  volverBarra: {
    backgroundColor: MINIMAL.fondo,
    paddingHorizontal: 12,
  },
  volverBoton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingRight: 12,
    gap: 2,
  },
  volverTexto: {
    color: MINIMAL.tintaSuave,
    fontSize: 16,
  },
});
