import React, { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Camera, ChevronDown, ChevronRight, History, User, type LucideIcon } from 'lucide-react-native';
import {
  FuenteMinimalContext,
  TextoMinimal,
} from '@/components/minimal/base';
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

function Fila({ fila, ultima }: { fila: FilaPerfilMinimal; ultima: boolean }) {
  return (
    <Pressable
      onPress={fila.onPress}
      style={({ pressed }) => [s.fila, !ultima && s.filaBorde, pressed && { opacity: 0.75 }]}
      accessibilityRole="button"
      accessibilityLabel={fila.title}
    >
      <fila.Icon size={19} color={MINIMAL.tenue} strokeWidth={1.7} />
      <View style={s.crece}>
        <TextoMinimal peso="medio" size={16}>{fila.title}</TextoMinimal>
        {fila.subtitle ? (
          <TextoMinimal size={13} color={MINIMAL.apagado} numberOfLines={2}>{fila.subtitle}</TextoMinimal>
        ) : null}
      </View>
      <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
    </Pressable>
  );
}

function NegocioPlegable({ children }: { children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <View style={s.grupo}>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
          setAbierto((v) => !v);
        }}
        style={({ pressed }) => [s.seccionCabecera, pressed && { opacity: 0.75 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        accessibilityLabel="Tu negocio"
        testID="perfil-negocio"
      >
        <TextoMinimal peso="medio" size={16} style={s.crece}>Tu negocio</TextoMinimal>
        {abierto
          ? <ChevronDown size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
          : <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />}
      </Pressable>
      {abierto ? <View style={s.negocioCuerpo}>{children}</View> : null}
    </View>
  );
}

function Grupo({ children }: { children: React.ReactNode }) {
  return <View style={s.grupo}>{children}</View>;
}

function SeccionPlegable({ seccion }: { seccion: SeccionPerfilMinimal }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <View style={s.seccion}>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
          setAbierta((v) => !v);
        }}
        style={({ pressed }) => [s.seccionCabecera, pressed && { opacity: 0.75 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        accessibilityLabel={seccion.kicker}
        testID={'perfil-seccion-' + seccion.kicker}
      >
        <TextoMinimal peso="medio" size={16} style={s.crece}>{seccion.kicker}</TextoMinimal>
        <TextoMinimal size={13} color={MINIMAL.apagado}>{String(seccion.rows.length)}</TextoMinimal>
        {abierta
          ? <ChevronDown size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
          : <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />}
      </Pressable>
      {abierta ? (
        <View style={s.seccionCuerpo}>
          {seccion.rows.map((fila, i) => (
            <Fila key={fila.title} fila={fila} ultima={i === seccion.rows.length - 1} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function PerfilTallerMinimal(p: Props) {
  const insets = useSafeAreaInsets();
  const anchoMax = p.ancho >= 768 ? 720 : undefined;

  if (p.cargando) {
    return (
      <FuenteMinimalContext.Provider value={p.inter}>
        <View style={[s.pantalla, s.centro]}>
          <ActivityIndicator color={MINIMAL.tenue} />
        </View>
      </FuenteMinimalContext.Provider>
    );
  }

  return (
    <FuenteMinimalContext.Provider value={p.inter}>
      <View style={[s.pantalla, { paddingTop: insets.top }]} testID="perfil-minimal">
        <ScrollView
          contentContainerStyle={[s.contenido, { paddingBottom: p.reservaInferior + p.reservaFlotante + 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[s.marco, anchoMax ? { maxWidth: anchoMax } : null]}>
            <View style={s.barra}>
              <TextoMinimal size={15} color={MINIMAL.tenue}>Cuenta</TextoMinimal>
            </View>
            <TextoMinimal peso="semi" size={p.ancho >= 768 ? 40 : 36} style={s.titulo} accessibilityRole="header">
              Tu taller
            </TextoMinimal>

            <View style={s.identidad}>
              <View>
                {p.foto ? (
                  <Image source={{ uri: p.foto }} style={s.avatar} />
                ) : (
                  <View style={[s.avatar, s.avatarVacio]}>
                    <User size={34} color={MINIMAL.apagado} strokeWidth={1.6} />
                  </View>
                )}
              </View>
              <View style={[s.crece, s.identidadTexto]}>
                <TextoMinimal peso="semi" size={24} numberOfLines={2} testID="perfil-nombre">{p.nombre}</TextoMinimal>
                {p.subtitulo ? (
                  <TextoMinimal size={15} color={MINIMAL.tenue} numberOfLines={2}>{p.subtitulo}</TextoMinimal>
                ) : null}
                {p.estado || p.etiquetas.length > 0 ? (
                  <View style={s.etiquetas}>
                    {p.estado ? (
                      <View style={s.etiqueta}><TextoMinimal size={12} color={MINIMAL.secundario}>{p.estado}</TextoMinimal></View>
                    ) : null}
                    {p.etiquetas.map((e) => (
                      <View key={e} style={s.etiqueta}><TextoMinimal size={12} color={MINIMAL.secundario}>{e}</TextoMinimal></View>
                    ))}
                  </View>
                ) : null}
                <View style={s.accionesIdentidad}>
                  {p.puedeCambiarFoto ? (
                    <Pressable
                      onPress={p.onCambiarFoto}
                      disabled={p.subiendoFoto}
                      style={({ pressed }) => [s.pildora, pressed && { opacity: 0.75 }]}
                      accessibilityRole="button"
                      accessibilityLabel="Cambiar foto"
                    >
                      {p.subiendoFoto
                        ? <ActivityIndicator size="small" color={MINIMAL.tinta} />
                        : <Camera size={15} color={MINIMAL.tinta} strokeWidth={1.7} />}
                      <TextoMinimal peso="medio" size={14}>Cambiar foto</TextoMinimal>
                    </Pressable>
                  ) : null}
                  {p.puedeGestionarPerfil ? (
                    <Pressable
                      onPress={p.onGestionarPerfil}
                      style={({ pressed }) => [s.pildora, pressed && { opacity: 0.75 }]}
                      accessibilityRole="button"
                      accessibilityLabel="Gestionar perfil"
                      testID="perfil-gestionar"
                    >
                      <TextoMinimal peso="medio" size={14}>Gestionar perfil</TextoMinimal>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            {p.datos.length > 0 ? (
              <Grupo>
                {p.datos.map((d, i) => (
                  <View key={d.etiqueta} style={[s.dato, i < p.datos.length - 1 && s.filaBorde]} testID={'perfil-dato-' + d.etiqueta}>
                    <TextoMinimal size={15} color={MINIMAL.tenue}>{d.etiqueta}</TextoMinimal>
                    <TextoMinimal peso="medio" size={15} style={s.datoValor} numberOfLines={2}>{d.valor}</TextoMinimal>
                  </View>
                ))}
              </Grupo>
            ) : null}

            {p.puedeVerHistorial ? (
              <Grupo>
                <Pressable
                  onPress={p.onHistorial}
                  style={({ pressed }) => [s.fila, pressed && { opacity: 0.75 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Historial de cotizaciones"
                  testID="perfil-historial"
                >
                  <History size={19} color={MINIMAL.tenue} strokeWidth={1.7} />
                  <TextoMinimal peso="medio" size={16} style={s.crece}>Historial de cotizaciones</TextoMinimal>
                  <ChevronRight size={18} color={MINIMAL.apagado} strokeWidth={1.7} />
                </Pressable>
              </Grupo>
            ) : null}

            {p.negocio ? <NegocioPlegable>{p.negocio}</NegocioPlegable> : null}

            {!p.esMecanico && p.secciones.length > 0 ? (
              <Grupo>
                {p.secciones.map((seccion, i) => (
                  <View key={seccion.kicker} style={i < p.secciones.length - 1 ? s.filaBorde : null}>
                    <SeccionPlegable seccion={seccion} />
                  </View>
                ))}
              </Grupo>
            ) : null}

            {p.esMecanico && p.herramientasMecanico.length > 0 ? (
              <Grupo>
                {p.herramientasMecanico.map((fila, i) => (
                  <Fila key={fila.title} fila={fila} ultima={i === p.herramientasMecanico.length - 1} />
                ))}
              </Grupo>
            ) : null}

            <TextoMinimal size={13} color={MINIMAL.apagado} style={s.kicker}>Cuenta</TextoMinimal>
            <Grupo>
              {p.cuenta.map((fila, i) => (
                <Fila key={fila.title} fila={fila} ultima={i === p.cuenta.length - 1 && !p.alertasNavegador} />
              ))}
              {p.alertasNavegador ? <View style={s.alertas}>{p.alertasNavegador}</View> : null}
            </Grupo>

            <Pressable
              onPress={p.onCerrarSesion}
              disabled={p.cerrandoSesion}
              style={({ pressed }) => [s.salir, pressed && { opacity: 0.75 }]}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
              testID="perfil-cerrar-sesion"
            >
              {p.cerrandoSesion ? <ActivityIndicator size="small" color="#E58A8A" /> : null}
              <TextoMinimal peso="medio" size={16} color="#E58A8A">
                {p.cerrandoSesion ? 'Cerrando sesión…' : 'Cerrar sesión'}
              </TextoMinimal>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </FuenteMinimalContext.Provider>
  );
}

export function FilaAlertasIcono() {
  return <Bell size={19} color={MINIMAL.tenue} strokeWidth={1.7} />;
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  centro: { alignItems: 'center', justifyContent: 'center' },
  contenido: { paddingHorizontal: 20 },
  marco: { width: '100%', alignSelf: 'center', gap: 14 },
  barra: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  titulo: { letterSpacing: -0.8, marginBottom: 6 },
  identidad: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 6 },
  identidadTexto: { gap: 4 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: MINIMAL.elevado },
  avatarVacio: { alignItems: 'center', justifyContent: 'center' },
  etiquetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  etiqueta: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: MINIMAL.elevado,
  },
  accionesIdentidad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  pildora: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  grupo: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    overflow: 'hidden',
  },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  filaBorde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)' },
  crece: { flex: 1, minWidth: 0 },
  dato: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 54,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  datoValor: { flexShrink: 1, textAlign: 'right' },
  negocio: { gap: 12 },
  negocioCuerpo: { padding: 12, gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  seccion: {},
  seccionCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 58,
    paddingHorizontal: 18,
  },
  seccionCuerpo: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  kicker: { marginTop: 6, marginLeft: 6 },
  alertas: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.08)' },
  salir: {
    marginTop: 6,
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
  },
});
