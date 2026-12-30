import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ColorValue } from 'react-native';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  FileText,
  Home,
  Menu,
  MessageCircle,
  Plus,
  Users,
  Wrench,
} from 'lucide-react-native';
import { InstitutionalText } from '@/design-system/components/InstitutionalText';
import { hostIconPlateColor, hostIconPlateStyle } from '@/app/design-system/styles/institutionalSemantic';
import { BORDERS, COLORS, SPACING, TYPOGRAPHY, platformShadow } from '@/app/design-system/tokens';
import { webKeyboardProps } from '@/utils/webKeyboard';
import { ICON_STROKE_WIDTH } from '@/design-system/iconography';
import { useAlerts } from '@/context/AlertsContext';
import { useAuth } from '@/context/AuthContext';
import { useChats } from '@/context/ChatsContext';
import websocketService, { type NuevaSolicitudEvent } from '@/app/services/websocketService';
import { BotonAgente } from '@/components/agente-taller/BotonAgente';
import { useTallerShell } from '@/components/navigation/TallerShellContext';
import { MINIMAL } from '@/components/minimal/tokens';

const I = COLORS.institutional;
const FF = TYPOGRAPHY.fontFamily;

const SECCIONES = [
  { href: '/', etiqueta: 'Hoy', icono: Home, coincide: (ruta: string) => ruta === '/' || ruta === '/index' },
  { href: '/cotizaciones', etiqueta: 'Cotizaciones', icono: FileText, coincide: (ruta: string) => ruta === '/cotizaciones' || ruta.startsWith('/cotizaciones?') },
  { href: '/bandeja', etiqueta: 'Clientes', icono: Users, coincide: (ruta: string) => ruta === '/bandeja' || ruta.startsWith('/bandeja?') },
  { href: '/calendario', etiqueta: 'Agenda', icono: CalendarDays, coincide: (ruta: string) => ruta === '/calendario' || ruta.startsWith('/calendario?') },
  { href: '/ordenes', etiqueta: 'Servicios', icono: ClipboardList, coincide: (ruta: string) => ruta === '/ordenes' || ruta.startsWith('/ordenes?') },
  { href: '/perfil', etiqueta: 'Menú', icono: Menu, coincide: (ruta: string) => ruta === '/perfil' || ruta.startsWith('/perfil?') },
] as const;

type Props = {
  nombre: string;
  porAgendar: number;
  variante: 'lateral' | 'marca';
  porRevisar?: number;
};

export function TallerChrome({ nombre, porAgendar, porRevisar = 0, variante }: Props) {
  const insets = useSafeAreaInsets();
  const ruta = usePathname();
  /** Bloque 1 minimalista: solo la lista de cotizaciones usa el cromado oscuro. */
  const oscuro = ruta === '/cotizaciones' || ruta === '/' || ruta === '/index' || ruta === '/perfil' || ruta === '/historial-cotizaciones';
  const tintaNav = oscuro ? MINIMAL.tinta : I.ink;
  const { estadoProveedor, usuario, puede } = useAuth();
  /** En móvil, Hoy trae su propio saludo con Mensajes y Notificaciones. */
  const hoyConEncabezado = (ruta === '/' || ruta === '/index')
    && estadoProveedor?.estado_verificacion === 'aprobado'
    && puede('servicios');
  const [fotoFallida, setFotoFallida] = useState(false);
  const fotoTaller = estadoProveedor?.datos_proveedor?.foto_perfil || usuario?.foto_perfil || '';
  const { alertasNoLeidas } = useAlerts();
  const { totalMensajesNoLeidos } = useChats();
  const [solicitudesNuevas, setSolicitudesNuevas] = useState(0);

  useEffect(() => {
    setFotoFallida(false);
  }, [fotoTaller]);

  useEffect(() => {
    const unsubscribe = websocketService.onNuevaSolicitud((_event: NuevaSolicitudEvent) => {
      setSolicitudesNuevas((prev) => prev + 1);
    });
    return unsubscribe;
  }, []);

  const { abrirNuevaCotizacion } = useTallerShell();
  const avisos = alertasNoLeidas + solicitudesNuevas;
  const marca = (
    <Pressable
      onPress={() => router.push('/(tabs)')}
      style={styles.marca}
      accessibilityRole="button"
      accessibilityLabel={nombre || 'Inicio'}
    >
      <View style={[styles.marcaIcono, !fotoTaller || fotoFallida ? hostIconPlateStyle : null]}>
        {fotoTaller && !fotoFallida ? (
          <Image
            source={{ uri: fotoTaller }}
            style={styles.marcaFoto}
            contentFit="cover"
            onError={() => setFotoFallida(true)}
            accessibilityLabel={`Foto de ${nombre || 'taller'}`}
          />
        ) : (
          <Wrench size={16} color={hostIconPlateColor} strokeWidth={2.25} />
        )}
      </View>
      <InstitutionalText role="h5" numberOfLines={1} style={[styles.marcaNombre, oscuro && { color: MINIMAL.tinta }]}>
        {nombre || 'Taller'}
      </InstitutionalText>
    </Pressable>
  );

  const utilidades = (
    <View style={styles.utilidades}>
      <IconoNav
        label="Notificaciones"
        onPress={() => {
          setSolicitudesNuevas(0);
          router.push('/notificaciones');
        }}
        conteo={avisos}
      >
        <Bell size={20} color={tintaNav} strokeWidth={ICON_STROKE_WIDTH} />
      </IconoNav>
      <IconoNav
        label="Mensajes"
        onPress={() => router.push('/(tabs)/chats')}
        conteo={totalMensajesNoLeidos}
      >
        <MessageCircle size={20} color={tintaNav} strokeWidth={ICON_STROKE_WIDTH} />
      </IconoNav>
      <IconoNav label="Servicios" onPress={() => router.push('/(tabs)/ordenes')}>
        <ClipboardList size={20} color={tintaNav} strokeWidth={ICON_STROKE_WIDTH} />
      </IconoNav>
      <IconoNav label="Menú" onPress={() => router.push('/(tabs)/perfil')}>
        <Menu size={20} color={tintaNav} strokeWidth={ICON_STROKE_WIDTH} />
      </IconoNav>
    </View>
  );

  if (variante === 'marca') {
    if (hoyConEncabezado || ruta === '/perfil') return null;
    return (
      <View style={[styles.marcaBar, oscuro && styles.marcaBarOscura, { paddingTop: Math.max(insets.top, SPACING.fixed.xs) }]}>
        {marca}
        {utilidades}
      </View>
    );
  }

  return (
    <View style={[styles.lateral, oscuro && styles.lateralOscuro, { paddingTop: Math.max(insets.top, SPACING.fixed.md) }]}>
      {marca}
      <ScrollView style={styles.lateralScroll} contentContainerStyle={styles.lateralLista}>
        <View accessibilityRole="tablist" style={styles.lateralLista}>
          {SECCIONES.map((seccion) => {
            const activa = seccion.coincide(ruta);
            const conteo = seccion.etiqueta === 'Agenda' ? porAgendar
              : seccion.etiqueta === 'Cotizaciones' ? porRevisar : 0;
            const Icono = seccion.icono;
            return (
              <Pressable
                key={seccion.etiqueta}
                onPress={() => router.navigate(seccion.href as Href)}
                style={[styles.navItem, activa && styles.navItemOn, oscuro && activa && styles.navItemOnOscuro]}
                accessibilityRole="tab"
                accessibilityState={{ selected: activa }}
              >
                <Icono size={18} color={oscuro ? (activa ? MINIMAL.tinta : MINIMAL.tenue) : (activa ? I.primary : I.ink)} strokeWidth={ICON_STROKE_WIDTH} />
                <InstitutionalText role={activa ? 'bodyBold' : 'body'} color={activa ? 'primary' : 'ink'} style={[styles.navTexto, oscuro && { color: activa ? MINIMAL.tinta : MINIMAL.tenue }]}>
                  {seccion.etiqueta}
                </InstitutionalText>
                {conteo > 0 ? (
                  <View style={[styles.navBadge, oscuro && styles.contadorOscuro]}>
                    <InstitutionalText role="captionBold" color="onPrimary" style={oscuro ? { color: MINIMAL.tinta } : undefined}>
                      {conteo > 9 ? '9+' : String(conteo)}
                    </InstitutionalText>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {([
          ['Notificaciones', Bell, avisos, '/notificaciones'],
          ['Mensajes', MessageCircle, totalMensajesNoLeidos, '/(tabs)/chats'],
        ] as const).map(([etiqueta, Icono, conteo, href]) => (
          <Pressable
            key={etiqueta}
            onPress={() => {
              if (href === '/notificaciones') setSolicitudesNuevas(0);
              router.push(href);
            }}
            style={styles.navItem}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
          >
            <Icono size={18} color={oscuro ? MINIMAL.tenue : I.ink} strokeWidth={ICON_STROKE_WIDTH} />
            <InstitutionalText role="body" style={[styles.navTexto, oscuro && { color: MINIMAL.tenue }]}>{etiqueta}</InstitutionalText>
            {conteo > 0 ? <InstitutionalText role="captionBold" color="primary" style={oscuro ? { color: MINIMAL.tenue } : undefined}>{String(conteo)}</InstitutionalText> : null}
          </Pressable>
        ))}
      </ScrollView>
      <BotonAgente etiqueta="Agente del taller" ancho minimal={oscuro} />
      <Pressable
        onPress={abrirNuevaCotizacion}
        style={[styles.cta, oscuro && styles.ctaOscuro]}
        accessibilityRole="button"
        accessibilityLabel="Nueva cotización"
        {...webKeyboardProps(false, abrirNuevaCotizacion)}
      >
        <Plus size={16} color={oscuro ? MINIMAL.sobreBlanco : I.onDark} strokeWidth={ICON_STROKE_WIDTH} />
        <InstitutionalText role="bodyBold" color={I.onDark} style={oscuro ? { color: MINIMAL.sobreBlanco } : undefined}>Nueva cotización</InstitutionalText>
      </Pressable>
    </View>
  );
}

export function NuevaCotizacionFlotante({ bottom }: { bottom: number }) {
  const rutaEdge = usePathname(); const oscuro = rutaEdge === '/cotizaciones' || rutaEdge === '/' || rutaEdge === '/index' || rutaEdge === '/perfil' || rutaEdge === '/historial-cotizaciones';
  const { width } = useWindowDimensions();
  const estrecho = oscuro && width < 360;
  const { abrirNuevaCotizacion, fijarReservaLista } = useTallerShell();
  useEffect(() => () => fijarReservaLista(0), [fijarReservaLista]);
  return (
    <View
      pointerEvents="box-none"
      onLayout={(event) => fijarReservaLista(Math.ceil(event.nativeEvent.layout.height))}
      style={[styles.flotanteWrap, styles.flotanteAire, { bottom }]}
    >
      <View style={styles.flotanteFila} pointerEvents="box-none">
        <Pressable
          onPress={abrirNuevaCotizacion}
          style={[styles.flotante, oscuro && styles.flotanteOscuro, estrecho && { paddingHorizontal: 10 }]}
          accessibilityRole="button"
          accessibilityLabel="Nueva cotización"
          {...webKeyboardProps(false, abrirNuevaCotizacion)}
        >
          <Plus size={16} color={oscuro ? MINIMAL.sobreBlanco : I.onDark} strokeWidth={2.25} />
          <InstitutionalText role="bodyBold" color={I.onDark} style={oscuro ? { color: MINIMAL.sobreBlanco } : undefined}>Nueva cotización</InstitutionalText>
        </Pressable>
        <BotonAgente minimal={oscuro} compacto={estrecho} />
      </View>
    </View>
  );
}

export function AgendaTabIcon({
  color,
  focused,
  conteo,
}: {
  color: ColorValue;
  focused: boolean;
  conteo: number;
}) {
  const oscuro = usePathname() === '/cotizaciones';
  return (
    <View>
      <CalendarDays size={22} color={color} strokeWidth={focused ? 2 : 1.75} />
      {conteo > 0 ? (
        <View style={[styles.tabBadge, oscuro && styles.contadorOscuro]}>
          <InstitutionalText role="captionBold" color="onPrimary" style={[styles.tabBadgeText, oscuro && { color: MINIMAL.tinta }]}>
            {conteo > 9 ? '9+' : String(conteo)}
          </InstitutionalText>
        </View>
      ) : null}
    </View>
  );
}

function IconoNav({
  children,
  label,
  onPress,
  conteo = 0,
}: {
  children: React.ReactNode;
  label: string;
  onPress: () => void;
  conteo?: number;
}) {
  const oscuro = usePathname() === '/cotizaciones';
  return (
    <Pressable onPress={onPress} style={styles.icono} accessibilityRole="button" accessibilityLabel={label}>
      {children}
      {conteo > 0 ? <View style={[styles.punto, oscuro && { backgroundColor: MINIMAL.tintaSuave }]} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  lateral: {
    width: 216,
    zIndex: 20,
    gap: SPACING.fixed.sm,
    paddingHorizontal: SPACING.fixed.sm,
    paddingBottom: SPACING.fixed.md,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: I.hairline,
    backgroundColor: I.paper,
  },
  lateralScroll: {
    flex: 1,
  },
  lateralLista: {
    gap: 4,
  },
  marcaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.fixed.sm,
    paddingHorizontal: SPACING.fixed.md,
    paddingBottom: SPACING.fixed.xs,
    backgroundColor: I.canvas,
  },
  marcaBarOscura: {
    backgroundColor: MINIMAL.fondo,
  },
  lateralOscuro: {
    backgroundColor: MINIMAL.fondo,
    borderRightColor: MINIMAL.borde,
  },
  contadorOscuro: {
    backgroundColor: MINIMAL.accionSecundaria,
  },
  navItemOnOscuro: {
    backgroundColor: MINIMAL.elevado,
  },
  ctaOscuro: {
    backgroundColor: MINIMAL.blanco,
    borderRadius: 22,
  },
  flotanteOscuro: {
    backgroundColor: MINIMAL.blanco,
    minHeight: 56,
    borderRadius: 28,
    paddingHorizontal: 22,
  },
  marca: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.xs,
    flexShrink: 1,
    minWidth: 0,
    minHeight: 44,
  },
  marcaIcono: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  marcaFoto: {
    width: 36,
    height: 36,
  },
  marcaNombre: {
    flexShrink: 1,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  navItemOn: {
    backgroundColor: '#FFF0F6',
  },
  navTexto: {
    flex: 1,
  },
  navBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: I.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cta: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: I.surfaceDark,
  },
  utilidades: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  punto: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: I.primary,
  },
  flotanteWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 30,
    alignItems: 'center',
  },
  /** El aire entra en la caja medida para que el marco de la lista termine arriba. */
  flotanteAire: {
    paddingBottom: SPACING.fixed.sm,
  },
  flotanteFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flotante: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: BORDERS.radius.pill,
    backgroundColor: I.surfaceDark,
    ...platformShadow({
      shadowColor: COLORS.text.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 8,
    }),
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: I.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 13,
    lineHeight: 16,
    color: I.onPrimary,
    fontFamily: FF.sansSemiBold,
  },
});
