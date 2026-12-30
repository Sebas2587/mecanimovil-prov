import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  UIManager,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Bell,
  Building2,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Folder,
  History,
  Landmark,
  MessageCircle,
  Pencil,
  User,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { useAlerts } from '@/context/AlertsContext';
import { useChats } from '@/context/ChatsContext';
import websocketService from '@/app/services/websocketService';
import { BotonIconoMinimal, FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export type FilaPerfilMinimal = {
  Icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress: () => void;
};

export type SeccionPerfilMinimal = {
  kicker: string;
  rows: FilaPerfilMinimal[];
};

export type DatoPerfilMinimal = { etiqueta: string; valor: string };

type Props = {
  cargando: boolean;
  ancho: number;
  inter: boolean;
  nombre: string;
  subtitulo: string | null;
  foto: string | null;
  estado: string | null;
  etiquetas: string[];
  puedeCambiarFoto: boolean;
  subiendoFoto: boolean;
  onCambiarFoto: () => void;
  puedeGestionarPerfil: boolean;
  onGestionarPerfil: () => void;
  datos: DatoPerfilMinimal[];
  puedeVerHistorial: boolean;
  onHistorial: () => void;
  negocio: React.ReactNode;
  secciones: SeccionPerfilMinimal[];
  herramientasMecanico: FilaPerfilMinimal[];
  esMecanico: boolean;
  cuenta: FilaPerfilMinimal[];
  alertasNavegador: React.ReactNode;
  cerrandoSesion: boolean;
  onCerrarSesion: () => void;
  reservaInferior: number;
  reservaFlotante: number;
};

function animar() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}

function AccesosPerfil() {
  const { alertasNoLeidas } = useAlerts();
  const { totalMensajesNoLeidos } = useChats();
  const [nuevas, setNuevas] = useState(0);
  useEffect(() => {
    const cancelar = websocketService.onNuevaSolicitud(() => setNuevas((n) => n + 1));
    return cancelar;
  }, []);
  return (
    <View style={s.accesos} testID="perfil-accesos">
      <View>
        <BotonIconoMinimal onPress={() => router.push('/(tabs)/chats')} label="Mensajes" testID="perfil-mensajes">
          <MessageCircle size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
        </BotonIconoMinimal>
        {totalMensajesNoLeidos > 0 ? <View style={s.punto} pointerEvents="none" /> : null}
      </View>
      <View>
        <BotonIconoMinimal
          onPress={() => {
            setNuevas(0);
            router.push('/notificaciones');
          }}
          label="Notificaciones"
          testID="perfil-notificaciones"
        >
          <Bell size={20} color={MINIMAL.tinta} strokeWidth={1.8} />
        </BotonIconoMinimal>
        {alertasNoLeidas + nuevas > 0 ? <View style={s.punto} pointerEvents="none" /> : null}
      </View>
    </View>
  );
}

function Fila({ fila, compacta = false }: { fila: FilaPerfilMinimal; compacta?: boolean }) {
  return (
    <Pressable
      onPress={fila.onPress}
      style={({ pressed }) => [s.fila, compacta && s.filaInterna, pressed && s.presionado]}
      accessibilityRole="button"
      accessibilityLabel={fila.title}
    >
      <fila.Icon size={18} color={MINIMAL.tenue} strokeWidth={1.7} />
      <TextoMinimal peso={compacta ? 'regular' : 'medio'} size={15} style={s.crece} numberOfLines={2}>
        {fila.title === 'Privacidad, datos y términos' ? 'Privacidad y términos' : fila.title}
      </TextoMinimal>
      <ChevronRight size={17} color={MINIMAL.apagado} strokeWidth={1.7} />
    </Pressable>
  );
}

function Plegable({
  titulo,
  Icon,
  testID,
  children,
}: {
  titulo: string;
  Icon: LucideIcon;
  testID: string;
  children: React.ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <View>
      <Pressable
        onPress={() => {
          animar();
          setAbierta((v) => !v);
        }}
        style={({ pressed }) => [s.fila, pressed && s.presionado]}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        accessibilityLabel={titulo}
        testID={testID}
      >
        <Icon size={18} color={MINIMAL.tenue} strokeWidth={1.7} />
        <TextoMinimal peso="medio" size={15} style={s.crece}>{titulo}</TextoMinimal>
        {abierta
          ? <ChevronDown size={17} color={MINIMAL.apagado} strokeWidth={1.7} />
          : <ChevronRight size={17} color={MINIMAL.apagado} strokeWidth={1.7} />}
      </Pressable>
      {abierta ? <View style={s.interior}>{children}</View> : null}
    </View>
  );
}

function iconoSeccion(kicker: string): LucideIcon {
  if (kicker === 'Operar') return ClipboardList;
  if (kicker === 'Créditos') return CreditCard;
  if (kicker === 'Cobros') return Landmark;
  if (kicker === 'Herramientas') return Wrench;
  return Folder;
}

export function PerfilTallerMinimal(p: Props) {
  const insets = useSafeAreaInsets();
  const escritorio = Platform.OS === 'web' && p.ancho >= 1024 && !p.esMecanico;
  const anchoMax = p.ancho >= 768 ? 720 : undefined;
  const conAccesos = !p.esMecanico && !escritorio;
  const datos = p.datos.filter((d) => d.etiqueta !== 'Taller');
  const detalle = [p.estado, ...p.etiquetas].filter(Boolean).join(' · ');

  const estrecho = p.ancho < 360;
  const editarIcono = (
    <BotonIconoMinimal onPress={p.onGestionarPerfil} label="Gestionar perfil" testID="perfil-gestionar" style={{ backgroundColor: 'transparent', borderColor: 'transparent' }}>
      <Pencil size={15} color={MINIMAL.tenue} strokeWidth={1.7} />
    </BotonIconoMinimal>
  );
  const meta = detalle || p.puedeGestionarPerfil || p.puedeCambiarFoto ? (
                    <View style={s.meta}>
                      {detalle ? <TextoMinimal size={13} color={MINIMAL.tenue} style={s.detalle}>{detalle}</TextoMinimal> : null}
                      {p.puedeGestionarPerfil && !(conAccesos && estrecho) ? (
                        <Pressable
                          onPress={p.onGestionarPerfil}
                          style={({ pressed }) => [s.editar, pressed && s.presionado]}
                          accessibilityRole="button"
                          accessibilityLabel="Gestionar perfil"
                          testID="perfil-gestionar"
                        >
                          <Pencil size={13} color={MINIMAL.tenue} strokeWidth={1.7} />
                          <TextoMinimal size={13} color={MINIMAL.tenue}>Editar</TextoMinimal>
                        </Pressable>
                      ) : null}
                      {p.puedeCambiarFoto ? (
                        <Pressable
                          onPress={p.onCambiarFoto}
                          disabled={p.subiendoFoto}
                          style={({ pressed }) => [s.editar, pressed && s.presionado]}
                          accessibilityRole="button"
                          accessibilityLabel="Cambiar foto de perfil"
                        >
                          <TextoMinimal size={13} color={MINIMAL.tenue}>Cambiar foto</TextoMinimal>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null;

  if (p.cargando) {
    return (
      <FuenteMinimalContext.Provider value={p.inter}>
        <View style={[s.pantalla, s.centro]}>
          <ActivityIndicator color={MINIMAL.tenue} />
        </View>
      </FuenteMinimalContext.Provider>
    );
  }

  const items: { key: string; node: React.ReactNode }[] = [];
  if (datos.length > 0) {
    items.push({
      key: 'datos',
      node: (
        <Plegable titulo="Datos del taller" Icon={Building2} testID="perfil-datos">
          {datos.map((d) => (
            <View key={d.etiqueta} style={s.dato} testID={'perfil-dato-' + d.etiqueta}>
              <TextoMinimal size={14} color={MINIMAL.tenue}>{d.etiqueta}</TextoMinimal>
              <TextoMinimal peso="medio" size={14} style={s.datoValor}>{d.valor}</TextoMinimal>
            </View>
          ))}
        </Plegable>
      ),
    });
  }
  if (p.puedeVerHistorial) {
    items.push({
      key: 'historial',
      node: (
        <Pressable
          onPress={p.onHistorial}
          style={({ pressed }) => [s.fila, pressed && s.presionado]}
          accessibilityRole="button"
          accessibilityLabel="Historial de cotizaciones"
          testID="perfil-historial"
        >
          <History size={18} color={MINIMAL.tenue} strokeWidth={1.7} />
          <TextoMinimal peso="medio" size={15} style={s.crece}>Historial de cotizaciones</TextoMinimal>
          <ChevronRight size={17} color={MINIMAL.apagado} strokeWidth={1.7} />
        </Pressable>
      ),
    });
  }
  if (p.negocio) {
    items.push({
      key: 'negocio',
      node: (
        <Plegable titulo="Tu negocio" Icon={BarChart3} testID="perfil-negocio">
          <View style={s.negocio}>{p.negocio}</View>
        </Plegable>
      ),
    });
  }
  if (!p.esMecanico) {
    for (const seccion of p.secciones) {
      items.push({
        key: 'sec-' + seccion.kicker,
        node: (
          <Plegable titulo={seccion.kicker} Icon={iconoSeccion(seccion.kicker)} testID={'perfil-seccion-' + seccion.kicker}>
            {seccion.rows.map((fila) => <Fila key={fila.title} fila={fila} compacta />)}
          </Plegable>
        ),
      });
    }
  }
  // La barra superior anterior daba acceso directo a Servicios a todo usuario que no fuera mecánico.
  if (conAccesos && !p.secciones.some((sec) => sec.rows.some((fila) => fila.title === 'Servicios'))) {
    items.push({
      key: 'servicios',
      node: <Fila fila={{ Icon: ClipboardList, title: 'Servicios', onPress: () => router.push('/(tabs)/ordenes') }} />,
    });
  }
  if (p.esMecanico) {
    for (const fila of p.herramientasMecanico) items.push({ key: fila.title, node: <Fila fila={fila} /> });
  }
  for (const fila of p.cuenta) items.push({ key: fila.title, node: <Fila fila={fila} /> });
  if (p.alertasNavegador) items.push({ key: 'alertas', node: p.alertasNavegador });

  const avatar = p.foto ? (
    <Image source={{ uri: p.foto }} style={s.avatar} />
  ) : (
    <View style={[s.avatar, s.avatarVacio]}>
      <User size={26} color={MINIMAL.apagado} strokeWidth={1.6} />
    </View>
  );


  return (
    <FuenteMinimalContext.Provider value={p.inter}>
      <View style={[s.pantalla, { paddingTop: insets.top }]} testID="perfil-minimal">
        <ScrollView
          contentContainerStyle={[
            s.contenido,
            estrecho && { paddingHorizontal: 16 },
            { paddingBottom: p.reservaInferior + p.reservaFlotante + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[s.marco, anchoMax ? { maxWidth: anchoMax } : null]}>
            <View style={[s.encabezado, conAccesos && estrecho && s.encabezadoEstrecho]} testID="perfil-encabezado">
              <View style={[s.identidad, estrecho && { gap: 10 }]}>
                {p.puedeCambiarFoto ? (
                  <Pressable
                    onPress={p.onCambiarFoto}
                    disabled={p.subiendoFoto}
                    accessibilityRole="button"
                    accessibilityLabel="Cambiar foto"
                    style={s.avatarBoton}
                  >
                    {avatar}
                    <View style={s.camara}>
                      {p.subiendoFoto
                        ? <ActivityIndicator size="small" color={MINIMAL.tinta} />
                        : <Camera size={12} color={MINIMAL.tinta} strokeWidth={1.8} />}
                    </View>
                  </Pressable>
                ) : avatar}
                <View style={s.crece}>
                  <View style={s.nombreFila}>
                    <TextoMinimal peso="semi" size={escritorio || p.ancho >= 768 ? 26 : 21} style={[s.titulo, s.crece]} accessibilityRole="header" testID="perfil-nombre">
                      {p.nombre}
                    </TextoMinimal>
                    {conAccesos && !estrecho ? <AccesosPerfil /> : null}
                    {conAccesos && estrecho && p.puedeGestionarPerfil ? editarIcono : null}
                  </View>
                  {p.subtitulo ? <TextoMinimal size={14} color={MINIMAL.tenue}>{p.subtitulo}</TextoMinimal> : null}
                  {!(conAccesos && estrecho) ? meta : null}
                </View>
              </View>
            {conAccesos && estrecho ? (
              <View style={s.segundaFilaEstrecha}>
                <View style={s.crece}>{meta}</View>
                <AccesosPerfil />
              </View>
            ) : null}
            </View>

            <View style={s.lista} testID="perfil-lista">
              {items.map((item, i) => (
                <View key={item.key} style={[i < items.length - 1 ? s.divisor : null]}>
                  {item.node}
                </View>
              ))}
            </View>

            <Pressable
              onPress={p.onCerrarSesion}
              disabled={p.cerrandoSesion}
              style={({ pressed }) => [s.salir, pressed && s.presionado]}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              testID="perfil-cerrar-sesion"
            >
              {p.cerrandoSesion ? <ActivityIndicator size="small" color="#E58A8A" /> : null}
              <TextoMinimal peso="medio" size={15} color="#E58A8A">
                {p.cerrandoSesion ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </TextoMinimal>
            </Pressable>
          </View>
        </ScrollView>

      </View>
    </FuenteMinimalContext.Provider>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  centro: { alignItems: 'center', justifyContent: 'center' },
  contenido: { paddingHorizontal: 20, paddingTop: 12 },
  marco: { width: '100%', alignSelf: 'center', gap: 14 },
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  encabezadoEstrecho: { flexDirection: 'column', alignItems: 'stretch', gap: 4 },
  segundaFilaEstrecha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  accesos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  punto: { position: 'absolute', top: 6, right: 6, width: 7, height: 7, borderRadius: 4, backgroundColor: MINIMAL.tinta },
  titulo: { letterSpacing: -0.5 },
  nombreFila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  identidad: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: MINIMAL.elevado },
  avatarBoton: { width: 48, height: 48 },
  camara: {
    position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11,
    backgroundColor: MINIMAL.accionSecundaria, alignItems: 'center', justifyContent: 'center',
  },
  avatarVacio: { alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  detalle: { flexShrink: 1 },
  editar: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  crece: { flex: 1, minWidth: 0 },
  lista: { backgroundColor: MINIMAL.tarjeta, borderRadius: 20, overflow: 'hidden' },
  divisor: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 16, paddingVertical: 4 },
  filaInterna: { paddingLeft: 30 },
  interior: { backgroundColor: '#101012' },
  presionado: { opacity: 0.75 },
  dato: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, paddingHorizontal: 16, paddingLeft: 46, paddingVertical: 9 },
  datoValor: { flexShrink: 1, textAlign: 'right' },
  negocio: { padding: 12, gap: 12 },
  salir: { minHeight: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
});
