import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Linking,
  useWindowDimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '@/context/AuthContext';
import { useAgenteTaller } from '@/context/AgenteTallerContext';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  User,
  Settings,
  Bell,
  ChevronRight,
  CreditCard,
  Wallet,
  History,
  TrendingUp,
  Landmark,
  Headphones,
  FileText,
  Store,
  Tags,
  MessageCircle,
  Bot,
  Sparkles,
  Camera,
  Bookmark,
  Users,
  Clock,
  Wrench,
  MapPinned,
  ClipboardList,
  type LucideIcon,
} from 'lucide-react-native';
import TabScreenWrapper from '@/components/TabScreenWrapper';
import Header from '@/components/Header';
import { COLORS, SPACING, TYPOGRAPHY, BORDERS } from '@/app/design-system/tokens';
import { InstitutionalTag } from '@/app/design-system/components/InstitutionalTag';
import { InstitutionalButton } from '@/app/design-system/components/InstitutionalButton';
import {
  Card,
  HostSectionKicker,
  hostScreenStyles,
} from '@/app/design-system/components';
import type { InstitutionalTagVariant } from '@/app/design-system/styles/institutionalTags';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { showAlert, showConfirm } from '@/utils/platformAlert';
import ServerConfig from '@/services/serverConfig';
import { candidatasFotoPerfil, esFotoAbsoluta, resolverFotoPerfil } from '@/utils/fotoPerfilMinimal';
import equipoTallerService, { type MiembroTaller } from '@/services/equipoTallerService';
import {
  obtenerEtiquetasPerfil,
  obtenerNombreDisplayPerfil,
  obtenerSubtituloTallerPerfil,
  type PerfilBadgeVariant,
} from '@/utils/perfilSesionDisplay';
import { PerformanceWidget } from '@/components/dashboard/PerformanceWidget';
import { FinanzasTallerCard } from '@/components/dashboard/FinanzasTallerCard';
import { FinanzasTallerCardSkeleton } from '@/components/dashboard/FinanzasTallerCardSkeleton';
import { useProveedorKpisResumen } from '@/hooks/useProveedorKpisResumen';
import {
  useSaldoCreditosQuery,
  useGananciasResumenQuery,
  useSuscripcionProveedorQuery,
  invalidateDashboardFinanzasQueries,
} from '@/hooks/useDashboardFinanzas';
import { navegarServiciosCompletados } from '@/utils/navegarServiciosCompletados';
import { PerfilTallerMinimal } from '@/components/minimal/PerfilTallerMinimal';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL } from '@/components/minimal/tokens';
import { CompletaTuTallerV7 } from '@/components/v7/AlertasConfiguracionV7';
import { resumenHorarioTaller, telefonoLegible } from '@/utils/perfilTallerMinimal';
import { horariosAPI } from '@/services/api';
import { parseHorariosApiResponse } from '@/utils/horariosProveedor';
import type { HorarioProveedor } from '@/services/api';

const I = COLORS.institutional;

export default function PerfilScreen() {
  const queryClient = useQueryClient();
  const lastFinanzasInvalidateRef = useRef(0);
  const FINANZAS_INVALIDATE_MIN_MS = 60_000;

  const {
    isAuthenticated,
    isLoading,
    estadoProveedor,
    usuario,
    logout,
    obtenerNombreProveedor,
    esSupervisor,
    esMecanicoEquipo,
    rolTaller,
    miembroId,
    puede,
  } = useAuth();
  const { abrir: abrirAgente } = useAgenteTaller();

  const { width: windowWidth } = useWindowDimensions();
  const insightsWide = windowWidth >= 720;

  const cuentaAprobadaPorAdmin = estadoProveedor?.estado_verificacion === 'aprobado';
  const dashboardFinanzasEnabled = Boolean(
    isAuthenticated && cuentaAprobadaPorAdmin && !isLoading,
  );

  const kpisResumen = useProveedorKpisResumen({
    enabled: dashboardFinanzasEnabled && !esMecanicoEquipo,
    dias: 30,
  });

  const rendimientoWidgetPeriod = useMemo(() => {
    if (kpisResumen.loading) {
      return `Consultando últimos ${kpisResumen.ventanaSolicitada} días · cargando…`;
    }
    if (kpisResumen.error) {
      return 'No se pudo cargar · toca para reintentar';
    }
    if (kpisResumen.data) {
      if (kpisResumen.ventanaDiasInformada == null) {
        return 'Periodo no informado · Toca para ver el índice completo';
      }
      return `Últimos ${kpisResumen.ventanaDiasInformada} días · Toca para ver el índice completo`;
    }
    return 'Sin datos de rendimiento';
  }, [
    kpisResumen.data,
    kpisResumen.loading,
    kpisResumen.error,
    kpisResumen.ventanaDiasInformada,
    kpisResumen.ventanaSolicitada,
  ]);

  const saldoCreditosQuery = useSaldoCreditosQuery(dashboardFinanzasEnabled && puede('finanzas'));
  const gananciasQuery = useGananciasResumenQuery(dashboardFinanzasEnabled && puede('finanzas'));
  const suscripcionQuery = useSuscripcionProveedorQuery(dashboardFinanzasEnabled && !esSupervisor);
  const saldoCreditos = saldoCreditosQuery.data;
  const gananciasResumen = gananciasQuery.data;
  const suscripcion = suscripcionQuery.data;
  const showFinanzasCard = puede('finanzas') && (saldoCreditos || saldoCreditosQuery.loading);
  const warningEmphasis = COLORS.warning.darker;

  const handlePerformanceWidgetPress = useCallback(() => {
    router.push('/rendimiento-kpis');
  }, []);

  const handleRecargarCreditos = useCallback(() => {
    router.push({ pathname: '/creditos', params: { tab: 'tienda' } });
  }, []);

  const handleFinanzasCardPress = useCallback(() => {
    router.push('/caja-taller' as never);
  }, []);

  const handleFinanzasCanalPress = useCallback((canal: 'app' | 'propias') => {
    navegarServiciosCompletados(router, { canal, mes: 'actual' });
  }, []);

  const handlePressPlanSuscripcion = useCallback(() => {
    router.push({ pathname: '/creditos', params: { tab: 'suscripcion' } });
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!isAuthenticated || !cuentaAprobadaPorAdmin) return;
      if (dashboardFinanzasEnabled && puede('finanzas')) {
        const now = Date.now();
        if (now - lastFinanzasInvalidateRef.current >= FINANZAS_INVALIDATE_MIN_MS) {
          lastFinanzasInvalidateRef.current = now;
          invalidateDashboardFinanzasQueries(queryClient);
        }
      }
    }, [
      cuentaAprobadaPorAdmin,
      dashboardFinanzasEnabled,
      isAuthenticated,
      puede,
      queryClient,
    ]),
  );
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [fotoMecanicoUrl, setFotoMecanicoUrl] = useState<string | null>(null);
  const [miembroEquipo, setMiembroEquipo] = useState<MiembroTaller | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const interCargada = useFuenteMinimal();
  const [horariosTaller, setHorariosTaller] = useState<HorarioProveedor[] | null>(null);

  React.useEffect(() => {
    let vigente = true;
    horariosAPI.obtenerMisHorarios()
      .then((data) => {
        if (vigente) setHorariosTaller(parseHorariosApiResponse(data));
      })
      .catch(() => {
        if (vigente) setHorariosTaller(null);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const [mediaBase, setMediaBase] = useState<string | null>(() => ServerConfig.getInstance().getMediaURLSync());
  const candidatasFoto = useMemo(
    () => candidatasFotoPerfil({
      esMecanico: Boolean(esMecanicoEquipo),
      fotoMecanico: fotoMecanicoUrl,
      fotoTaller: (estadoProveedor?.datos_proveedor as { foto_perfil?: string | null } | undefined)?.foto_perfil,
      fotoUsuario: usuario?.foto_perfil,
    }),
    [esMecanicoEquipo, fotoMecanicoUrl, estadoProveedor?.datos_proveedor, usuario?.foto_perfil],
  );
  const necesitaMediaBase = candidatasFoto.some((f) => !esFotoAbsoluta(f));
  React.useEffect(() => {
    if (!necesitaMediaBase) return;
    let vigente = true;
    ServerConfig.getInstance().getMediaBaseURL()
      .then((base) => { if (vigente) setMediaBase(base); })
      .catch(() => { /* Sin URL resoluble se muestran las iniciales. */ });
    return () => { vigente = false; };
  }, [necesitaMediaBase]);
  const fotosResueltas = useMemo(() => {
    // Esperar la base evita mostrar una foto secundaria antes que la principal.
    if (necesitaMediaBase && !mediaBase) return [];
    return candidatasFoto
      .map((f) => resolverFotoPerfil(f, mediaBase))
      .filter((f): f is string => Boolean(f));
  }, [candidatasFoto, mediaBase, necesitaMediaBase]);

  const cargarMiembroEquipo = useCallback(async () => {
    if (!esMecanicoEquipo && !esSupervisor) {
      setMiembroEquipo(null);
      return;
    }
    try {
      if (esMecanicoEquipo) {
        if (miembroId) {
          const propio = await equipoTallerService.obtener(miembroId);
          setMiembroEquipo(propio);
          if (propio.foto_url) setFotoMecanicoUrl(propio.foto_url);
          return;
        }
        const miembros = await equipoTallerService.listar({ rol: 'mecanico' });
        const propio =
          miembros.find((m: MiembroTaller) => m.usuario === usuario?.id)
          ?? miembros[0];
        if (propio) {
          setMiembroEquipo(propio);
          if (propio.foto_url) setFotoMecanicoUrl(propio.foto_url);
        }
        return;
      }
      if (esSupervisor && usuario?.id) {
        const miembros = await equipoTallerService.listar({ rol: 'supervisor' });
        const propio = miembros.find((m: MiembroTaller) => m.usuario === usuario.id);
        if (propio) setMiembroEquipo(propio);
      }
    } catch {
      // silencioso: las etiquetas usan fallback desde estadoProveedor
    }
  }, [esMecanicoEquipo, esSupervisor, miembroId, usuario?.id]);

  React.useEffect(() => {
    void cargarMiembroEquipo();
  }, [cargarMiembroEquipo]);

  const nombreDisplay = useMemo(
    () =>
      obtenerNombreDisplayPerfil({
        rolTaller,
        estadoProveedor,
        usuario,
        miembroEquipo,
        nombreProveedorFallback: obtenerNombreProveedor(),
      }),
    [rolTaller, estadoProveedor, usuario, miembroEquipo, obtenerNombreProveedor],
  );

  const subtituloTaller = useMemo(
    () => obtenerSubtituloTallerPerfil({ rolTaller, estadoProveedor }),
    [rolTaller, estadoProveedor],
  );

  const etiquetasPerfil = useMemo(
    () => obtenerEtiquetasPerfil({ rolTaller, estadoProveedor, miembroEquipo }),
    [rolTaller, estadoProveedor, miembroEquipo],
  );

  const cambiarFotoMecanico = async () => {
    if (!miembroId) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tus fotos para cambiar la imagen de perfil.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled || !result.assets[0]) return;
      setSubiendoFoto(true);
      const asset = result.assets[0];
      const actualizado = await equipoTallerService.subirFoto(miembroId, {
        uri: asset.uri,
        type: 'image/jpeg',
        name: `mecanico_${miembroId}.jpg`,
      });
      setFotoMecanicoUrl(actualizado.foto_url || asset.uri);
    } catch {
      Alert.alert('Error', 'No se pudo actualizar la foto de perfil.');
    } finally {
      setSubiendoFoto(false);
    }
  };

  const handleContactarSoporte = () => {
    const phoneNumber = '+56995945258';
    const message =
      'Hola, soy proveedor de la app MecaniMóvil y tengo un problema con la aplicación, pagos o configuración.';
    const url = `https://wa.me/${phoneNumber.replace('+', '')}?text=${encodeURIComponent(message)}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (!supported) {
          Alert.alert('Error', 'No se pudo abrir WhatsApp. Verificá que esté instalado.');
        } else return Linking.openURL(url);
      })
      .catch(() => {});
  };

  const handleCerrarSesion = () => {
    showConfirm('Cerrar sesión', '¿Seguro que querés salir?', {
      confirmText: 'Cerrar sesión',
      onConfirm: async () => {
        try {
          setIsLoggingOut(true);
          await logout();
        } catch {
          showAlert('Error', 'No se pudo cerrar la sesión.');
        } finally {
          setIsLoggingOut(false);
        }
      },
    });
  };

  const getEstadoTag = (): { label: string; variant: InstitutionalTagVariant } => {
    if (estadoProveedor?.verificado) return { label: 'Verificado', variant: 'success' };
    if (estadoProveedor?.estado_verificacion === 'aprobado' && !estadoProveedor?.verificado) {
      return { label: 'Validando documentación', variant: 'warning' };
    }
    switch (estadoProveedor?.estado_verificacion) {
      case 'pendiente':
        return { label: 'Pendiente de revisión', variant: 'warning' };
      case 'en_revision':
        return { label: 'En revisión', variant: 'primary' };
      case 'rechazado':
        return { label: 'Rechazado', variant: 'error' };
      default:
        return { label: 'Sin estado', variant: 'neutral' };
    }
  };

  type SettingRow = {
    Icon: LucideIcon;
    title: string;
    subtitle: string;
    onPress: () => void;
  };

  const gestionRows: SettingRow[] = useMemo(() => {
    // Cada fila depende del permiso: el mecánico de equipo solo ve lo que le habiliten.
    const rows: SettingRow[] = [];
    // «Servicios» = órdenes operativas. Catálogo/precios vive aquí (Mis servicios).
    if (puede('servicios')) {
      rows.push({
        Icon: ClipboardList,
        title: 'Servicios',
        subtitle: 'Órdenes en curso y terminadas',
        onPress: () => router.push('/(tabs)/ordenes'),
      });
      rows.push({
        Icon: Wrench,
        title: 'Mis servicios',
        subtitle: 'Catálogo, precios y disponibilidad',
        onPress: () => router.push('/mis-servicios'),
      });
      rows.push({
        Icon: Tags,
        title: 'Especialidades',
        subtitle: 'Marcas que atiendes',
        onPress: () => router.push('/especialidades-marcas'),
      });
    }
    if (puede('zonas_cobertura')) {
      rows.push({
        Icon: MapPinned,
        title: 'Zonas de servicio',
        subtitle: 'Cobertura geográfica',
        onPress: () => router.push('/zonas-servicio'),
      });
    }
    if (puede('mecanicos')) {
      rows.push({
        Icon: Users,
        title: 'Mi Equipo',
        subtitle: 'Mecánicos y rendimiento',
        onPress: () => router.push('/gestion-equipo'),
      });
    }
    if (!cuentaAprobadaPorAdmin && (!esMecanicoEquipo || puede('finanzas'))) {
      rows.push({
        Icon: TrendingUp,
        title: 'Rendimiento',
        subtitle: 'KPIs e insignias del taller',
        onPress: () => router.push('/rendimiento-kpis'),
      });
    }
    if (puede('horarios')) {
      rows.push({
        Icon: Clock,
        title: 'Horarios',
        subtitle: 'Agenda del taller y mecánicos',
        onPress: () => router.push('/configuracion-horarios'),
      });
    }
    return rows;
  }, [cuentaAprobadaPorAdmin, esMecanicoEquipo, esSupervisor, puede]);

  const creditoRows: SettingRow[] = useMemo(() => {
    if (esSupervisor || esMecanicoEquipo) return [];
    return [
      {
        Icon: CreditCard,
        title: 'Plan y créditos',
        subtitle: 'Suscripción y recarga. No es la caja del mes',
        onPress: () => router.push('/creditos'),
      },
      {
        Icon: Wallet,
        title: 'Saldo de créditos',
        subtitle: 'Cuánto queda y la liquidación',
        onPress: () => router.push('/creditos/saldo' as never),
      },
      {
        Icon: History,
        title: 'Historial de créditos',
        subtitle: 'Compras y consumos',
        onPress: () => router.push('/creditos/historial' as never),
      },
    ];
  }, [esSupervisor, esMecanicoEquipo]);

  const cobroRows: SettingRow[] = useMemo(() => {
    if (esSupervisor || esMecanicoEquipo) return [];
    return [
      {
        Icon: Landmark,
        title: 'Mercado Pago',
        subtitle: 'Cuenta para cobrar',
        onPress: () => router.push('/configuracion-mercadopago'),
      },
    ];
  }, [esSupervisor, esMecanicoEquipo]);

  const herramientasRows: SettingRow[] = useMemo(() => {
    const rows: SettingRow[] = [];
    if (!esMecanicoEquipo) {
      rows.push({
        Icon: Sparkles,
        title: 'Agente del taller',
        subtitle: 'Pregunta por tus servicios o crea uno conversando',
        onPress: abrirAgente,
      });
    }
    if (!esSupervisor && !esMecanicoEquipo) {
      rows.push({
        Icon: MessageCircle,
        title: 'Canales de mensajería',
        subtitle: 'WhatsApp, Facebook e Instagram',
        onPress: () => router.push('/configuracion-canales' as never),
      });
      rows.push({
        Icon: Bot,
        title: 'Agente IA',
        subtitle: 'Respuestas automáticas y cotizaciones',
        onPress: () => router.push('/configuracion-agente-ia' as never),
      });
    }
    if (!esMecanicoEquipo) {
      rows.push({
        Icon: FileText,
        title: 'Plantillas de cotización',
        subtitle: 'Cotizaciones guardadas por vehículo',
        onPress: () => router.push('/cotizaciones-plantillas' as never),
      });
      rows.push({
        Icon: Store,
        title: 'Casas de repuestos',
        subtitle: 'Dónde compras y a quién pides precio',
        onPress: () => router.push('/casas-repuestos' as never),
      });
      rows.push({
        Icon: Tags,
        title: 'Mis precios',
        subtitle: 'Lo que pagaste, para la próxima cotización',
        onPress: () => router.push('/mis-precios-repuestos' as never),
      });
    }
    return rows;
  }, [esSupervisor, esMecanicoEquipo]);

  type MenuSection = { kicker: string; rows: SettingRow[] };

  const menuSections = useMemo((): MenuSection[] => {
    const sections: MenuSection[] = [];
    if (gestionRows.length > 0) sections.push({ kicker: 'Operar', rows: gestionRows });
    if (creditoRows.length > 0) sections.push({ kicker: 'Créditos', rows: creditoRows });
    if (cobroRows.length > 0) sections.push({ kicker: 'Cobros', rows: cobroRows });
    if (herramientasRows.length > 0) sections.push({ kicker: 'Herramientas', rows: herramientasRows });
    return sections;
  }, [cobroRows, creditoRows, gestionRows, herramientasRows]);

  const datosTaller = estadoProveedor?.datos_proveedor as
    | {
        telefono?: string;
        direccion?: string;
        direccion_fisica?: { direccion_completa?: string };
      }
    | undefined;
  const nombreTaller = (estadoProveedor?.nombre || '').trim() || (!esMecanicoEquipo ? obtenerNombreProveedor() : '');
  const telefonoTaller = telefonoLegible(datosTaller?.telefono || (!esMecanicoEquipo ? usuario?.telefono : '') || '');
  const direccionTaller = (datosTaller?.direccion_fisica?.direccion_completa || datosTaller?.direccion || '').trim();
  const datosPerfil = [
    { etiqueta: 'Teléfono', valor: telefonoTaller },
    { etiqueta: 'Dirección', valor: direccionTaller },
    { etiqueta: 'Horario', valor: resumenHorarioTaller(horariosTaller) },
  ].filter((d) => Boolean(d.valor));

  const rolTexto = rolTaller === 'supervisor' ? 'Supervisor' : rolTaller === 'mecanico' ? 'Mecánico' : '';
  const subtituloPerfil = rolTaller === 'mandante'
    ? null
    : [rolTexto, subtituloTaller || nombreTaller].filter(Boolean).join(' · ') || null;

  const negocio = !esMecanicoEquipo && cuentaAprobadaPorAdmin ? (
    <View style={[styles.insightsStack, insightsWide && styles.insightsStackWide]}>
      <PerformanceWidget
        style={insightsWide ? styles.insightHalf : undefined}
        fill={insightsWide}
        progress={kpisResumen.progress}
        targetTierName={kpisResumen.targetTierName}
        periodSubtitle={rendimientoWidgetPeriod}
        isLoading={kpisResumen.loading && !kpisResumen.hasData}
        onPress={handlePerformanceWidgetPress}
      />
      {showFinanzasCard ? (
        saldoCreditos ? (
          <FinanzasTallerCard
            style={insightsWide ? styles.insightHalf : undefined}
            fill={insightsWide}
            ganancias={gananciasResumen}
            saldoCreditos={saldoCreditos}
            suscripcion={suscripcion}
            esSupervisor={esSupervisor}
            isLoadingGanancias={gananciasQuery.loading && !gananciasResumen}
            isLoadingCreditos={saldoCreditosQuery.loading && !saldoCreditos}
            warningEmphasis={warningEmphasis}
            onPress={handleFinanzasCardPress}
            onPressCanal={handleFinanzasCanalPress}
            onRecargarCreditos={handleRecargarCreditos}
            onPressPlan={handlePressPlanSuscripcion}
          />
        ) : (
          <FinanzasTallerCardSkeleton
            fill={insightsWide}
            style={insightsWide ? styles.insightHalf : undefined}
          />
        )
      ) : null}
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: MINIMAL.fondo }}>
    <TabScreenWrapper style={{ flex: 1, backgroundColor: MINIMAL.fondo }}>
      <Stack.Screen options={{ headerShown: false }} />
      {!esMecanicoEquipo ? <CompletaTuTallerV7 /> : null}
      <PerfilTallerMinimal
        cargando={isLoading}
        ancho={windowWidth}
        inter={interCargada}
        nombre={nombreDisplay}
        subtitulo={subtituloPerfil}
        foto={fotosResueltas[0] || null}
        fotosAlternativas={fotosResueltas.slice(1)}
        estado={rolTaller === 'mandante' ? getEstadoTag().label : null}
        etiquetas={etiquetasPerfil
          .map((b) => b.label.replace(/[^\p{L}\s]/gu, '').trim())
          .filter((e) => e && !(rolTaller === 'mandante' && e.toLocaleUpperCase('es-CL') === 'TALLER'))
          .filter((e) => !(subtituloPerfil || '').toLocaleLowerCase('es-CL').startsWith(e.toLocaleLowerCase('es-CL')))
          .map((e) => e.charAt(0).toLocaleUpperCase('es-CL') + e.slice(1).toLocaleLowerCase('es-CL'))}
        puedeCambiarFoto={esMecanicoEquipo}
        subiendoFoto={subiendoFoto}
        onCambiarFoto={() => void cambiarFotoMecanico()}
        puedeGestionarPerfil={!esSupervisor && !esMecanicoEquipo}
        onGestionarPerfil={() => router.push('/configuracion-perfil')}
        datos={datosPerfil}
        tallerPertenece={nombreTaller || subtituloTaller || ''}
        puedeVerHistorial={!esMecanicoEquipo}
        onHistorial={() => router.push('/historial-cotizaciones' as never)}
        negocio={negocio}
        secciones={menuSections}
        herramientasMecanico={[{
          Icon: Bookmark,
          title: 'Guías de reparación',
          subtitle: 'Procedimientos guardados por marca y modelo',
          onPress: () => router.push('/guias-reparacion' as never),
        }]}
        esMecanico={esMecanicoEquipo}
        cuenta={[
          ...(!esMecanicoEquipo ? [{
            Icon: Settings,
            title: 'Ajustes',
            subtitle: 'Taller, equipo, precios y notificaciones',
            onPress: () => router.push('/ajustes' as never),
          }] : [{
            Icon: Bell,
            title: 'Notificaciones',
            subtitle: 'Avisos del teléfono y horario de silencio',
            onPress: () => router.push('/preferencias-notificaciones' as never),
          }]),
          {
            Icon: FileText,
            title: 'Privacidad, datos y términos',
            subtitle: 'Exportar datos, preferencias y baja',
            onPress: () => router.push('/privacidad-datos'),
          },
          {
            Icon: Headphones,
            title: 'Contactar soporte',
            subtitle: 'Ayuda por WhatsApp',
            onPress: handleContactarSoporte,
          },
        ]}
        cerrandoSesion={isLoggingOut}
        onCerrarSesion={handleCerrarSesion}
      />
    </TabScreenWrapper>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background.default },
  centeredContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  loadingText: {
    marginTop: SPACING.sm,
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontFamily: TYPOGRAPHY.fontFamily.sansRegular,
  },
  surfaceCard: {
    marginBottom: SPACING.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  identityStatusTag: {
    position: 'absolute',
    top: SPACING.fixed.sm,
    right: SPACING.fixed.md,
    zIndex: 1,
    maxWidth: '46%',
  },
  profileIdentityRowWithStatus: {
    paddingRight: SPACING.xl,
  },
  insightsStack: {
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  insightsStackWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  insightHalf: {
    flex: 1,
    minWidth: 0,
  },
  menuGroupBlock: {
    marginBottom: SPACING.md,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 64,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.background.paper,
  },
  menuRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: I.hairline,
  },
  menuIconPlate: {
    width: 40,
    height: 40,
    borderRadius: BORDERS.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: I.surfaceSoft,
  },
  menuChevronPlate: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: I.surfaceSoft,
  },
  menuRowTitle: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
    fontWeight: TYPOGRAPHY.fontWeight.semibold as '600',
    color: I.ink,
  },
  menuRowSubtitle: {
    marginTop: 2,
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontFamily: TYPOGRAPHY.fontFamily.sansRegular,
    lineHeight: 18,
    color: I.body,
  },
  groupCard: {
    overflow: 'hidden',
  },
  hubDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: I.hairline,
    marginVertical: SPACING.sm,
  },
  hubSectionLabel: {
    fontSize: TYPOGRAPHY.styles.h6.fontSize,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
    fontWeight: '600',
    letterSpacing: TYPOGRAPHY.letterSpacing.wide,
    color: I.ink,
    marginBottom: SPACING.xs,
  },
  profileIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  profileMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  avatarWrap: { position: 'relative', flexShrink: 0 },
  fotoEditBtn: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: I.canvas,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: BORDERS.width.thin,
  },
  avatarPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: BORDERS.width.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontSize: TYPOGRAPHY.styles.h3.fontSize,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
    fontWeight: '600',
    lineHeight: Math.round(TYPOGRAPHY.styles.h3.fontSize * TYPOGRAPHY.styles.h3.lineHeight),
  },
  profileSubtitle: {
    fontSize: TYPOGRAPHY.styles.caption.fontSize,
    fontFamily: TYPOGRAPHY.fontFamily.sansRegular,
    lineHeight: Math.round(TYPOGRAPHY.styles.caption.fontSize * TYPOGRAPHY.styles.caption.lineHeight),
  },
  identityMetaRow: {
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  identityTagsRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  gestionarPerfilBtn: {
    flexShrink: 0,
  },
  rowText: { flex: 1, minWidth: 0 },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  logoutText: {
    fontSize: TYPOGRAPHY.fontSize.md,
    fontFamily: TYPOGRAPHY.fontFamily.sansSemiBold,
    fontWeight: TYPOGRAPHY.fontWeight.semibold as '600',
  },
});
