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
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BarChart3,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Folder,
  History,
  Landmark,
  Pencil,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { inicialesPerfil } from '@/utils/fotoPerfilMinimal';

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
  /** Fotos alternativas si la principal no carga. */
  fotosAlternativas?: string[];
  estado: string | null;
  etiquetas: string[];
  puedeCambiarFoto: boolean;
  subiendoFoto: boolean;
  onCambiarFoto: () => void;
  puedeGestionarPerfil: boolean;
  onGestionarPerfil: () => void;
  datos: DatoPerfilMinimal[];
  /** Mecánico: nombre del taller al que pertenece, solo lectura. */
  tallerPertenece?: string;
  puedeVerHistorial: boolean;
  onHistorial: () => void;
  negocio: React.ReactNode;
  secciones: SeccionPerfilMinimal[];
  herramientasMecanico: FilaPerfilMinimal[];
  esMecanico: boolean;
  cuenta: FilaPerfilMinimal[];
  cerrandoSesion: boolean;
  onCerrarSesion: () => void;
};

function animar() {
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}

function Fila({ fila, compacta = false, testID }: { fila: FilaPerfilMinimal; compacta?: boolean; testID?: string }) {
  return (
    <Pressable
      onPress={fila.onPress}
      style={({ pressed }) => [s.fila, compacta && s.filaInterna, pressed && s.presionado]}
      accessibilityRole="button"
      accessibilityLabel={fila.title}
      testID={testID}
    >
      {compacta ? null : <fila.Icon size={18} color={MINIMAL.tenue} strokeWidth={1.6} />}
      <TextoMinimal size={15} color={compacta ? MINIMAL.secundario : MINIMAL.tinta} style={s.crece} numberOfLines={2}>
        {fila.title === 'Privacidad, datos y términos' ? 'Privacidad y términos' : fila.title}
      </TextoMinimal>
      <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.6} />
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
        <Icon size={18} color={MINIMAL.tenue} strokeWidth={1.6} />
        <TextoMinimal size={15} style={s.crece}>{titulo}</TextoMinimal>
        {abierta
          ? <ChevronDown size={16} color={MINIMAL.apagado} strokeWidth={1.6} />
          : <ChevronRight size={16} color={MINIMAL.apagado} strokeWidth={1.6} />}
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
  const [fallidas, setFallidas] = useState<string[]>([]);
  const escritorio = Platform.OS === 'web' && p.ancho >= 1024 && !p.esMecanico;
  const estrecho = p.ancho < 360;
  const datos = p.datos.filter((d) => d.etiqueta !== 'Taller');

  const partesContexto: string[] = [];
  for (const parte of [p.subtitulo, p.estado, ...p.etiquetas]) {
    if (!parte) continue;
    for (const trozo of parte.split(' · ')) {
      const t = trozo.trim();
      if (t && !partesContexto.some((x) => x.toLocaleLowerCase('es-CL') === t.toLocaleLowerCase('es-CL'))) {
        partesContexto.push(t);
      }
    }
  }
  const contexto = partesContexto.join(' · ');

  if (p.cargando) {
    return (
      <FuenteMinimalContext.Provider value={p.inter}>
        <View style={[s.pantalla, s.centro]}>
          <ActivityIndicator color={MINIMAL.tenue} />
        </View>
      </FuenteMinimalContext.Provider>
    );
  }

  type Item = { key: string; node: React.ReactNode };
  const principal: Item[] = [];
  const gestion: Item[] = [];
  const cuenta: Item[] = [];

  if (p.esMecanico) {
    if (p.tallerPertenece) {
      principal.push({
        key: 'taller-pertenece',
        node: (
          <View style={s.fila} accessible accessibilityLabel={`Taller: ${p.tallerPertenece}`} testID="perfil-taller-pertenece">
            <Building2 size={18} color={MINIMAL.tenue} strokeWidth={1.6} />
            <TextoMinimal size={15} color={MINIMAL.tinta} style={s.crece}>Taller</TextoMinimal>
            <TextoMinimal size={15} color={MINIMAL.tenue} numberOfLines={1} style={{ maxWidth: '55%' }}>{p.tallerPertenece}</TextoMinimal>
          </View>
        ),
      });
    }
  } else if (datos.length > 0) {
    principal.push({
      key: 'datos',
      node: (
        <Plegable titulo="Datos del taller" Icon={Building2} testID="perfil-datos">
          {datos.map((d) => (
            <View key={d.etiqueta} style={s.dato} testID={'perfil-dato-' + d.etiqueta}>
              <TextoMinimal size={14} color={MINIMAL.tenue}>{d.etiqueta}</TextoMinimal>
              <TextoMinimal size={14} style={s.datoValor}>{d.valor}</TextoMinimal>
            </View>
          ))}
        </Plegable>
      ),
    });
  }
  if (p.puedeVerHistorial) {
    principal.push({
      key: 'historial',
      node: <Fila fila={{ Icon: History, title: 'Historial de cotizaciones', onPress: p.onHistorial }} testID="perfil-historial" />,
    });
  }
  if (p.negocio) {
    principal.push({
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
      gestion.push({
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
  if (!p.esMecanico && !escritorio && !p.secciones.some((sec) => sec.rows.some((fila) => fila.title === 'Servicios'))) {
    gestion.push({
      key: 'servicios',
      node: <Fila fila={{ Icon: ClipboardList, title: 'Servicios', onPress: () => router.push('/(tabs)/ordenes') }} />,
    });
  }
  if (p.esMecanico) {
    for (const fila of p.herramientasMecanico) principal.push({ key: fila.title, node: <Fila fila={fila} /> });
  }
  for (const fila of p.cuenta) cuenta.push({ key: fila.title, node: <Fila fila={fila} /> });

  const fotos = [p.foto, ...(p.fotosAlternativas || [])].filter((f): f is string => Boolean(f));
  const fotoActual = fotos.find((f) => !fallidas.includes(f)) || null;
  const avatar = (
    <View style={s.avatar}>
      {fotoActual ? (
        <Image
          key={fotoActual}
          source={{ uri: fotoActual }}
          style={s.imagen}
          resizeMode="cover"
          accessibilityLabel={'Foto de ' + p.nombre}
          testID="perfil-foto"
          onError={() => setFallidas((prev) => (prev.includes(fotoActual) ? prev : [...prev, fotoActual]))}
        />
      ) : (
        <TextoMinimal peso="medio" size={32} color={MINIMAL.secundario} testID="perfil-iniciales">
          {inicialesPerfil(p.nombre)}
        </TextoMinimal>
      )}
    </View>
  );

  const grupos = [principal, gestion, cuenta].filter((g) => g.length > 0);

  return (
    <FuenteMinimalContext.Provider value={p.inter}>
      <View style={[s.pantalla, { paddingTop: insets.top }]} testID="perfil-minimal">
        <ScrollView
          contentContainerStyle={[s.contenido, estrecho && { paddingHorizontal: 16 }, { paddingBottom: 32 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={s.marco}>
            <View style={s.encabezado} testID="perfil-encabezado">
              {p.puedeGestionarPerfil ? (
                <Pressable
                  onPress={p.onGestionarPerfil}
                  accessibilityRole="button"
                  accessibilityLabel="Editar foto del taller"
                  style={s.avatarBoton}
                >
                  {avatar}
                </Pressable>
              ) : avatar}

              <View style={s.identidad}>
                <TextoMinimal peso="semi" size={28} style={s.titulo} accessibilityRole="header" testID="perfil-nombre">
                  {p.nombre}
                </TextoMinimal>
                {contexto ? (
                  <TextoMinimal size={14} color={MINIMAL.tenue} style={s.detalle} numberOfLines={1} testID="perfil-contexto">
                    {contexto}
                  </TextoMinimal>
                ) : null}
                {p.puedeGestionarPerfil ? (
                  <Pressable
                    onPress={p.onGestionarPerfil}
                    style={({ pressed }) => [s.editar, pressed && s.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Gestionar perfil"
                    testID="perfil-gestionar"
                  >
                    <Pencil size={14} color={MINIMAL.secundario} strokeWidth={1.7} />
                    <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>Editar perfil</TextoMinimal>
                  </Pressable>
                ) : p.puedeCambiarFoto ? (
                  <Pressable
                    onPress={p.onCambiarFoto}
                    disabled={p.subiendoFoto}
                    style={({ pressed }) => [s.editar, pressed && s.presionado]}
                    accessibilityRole="button"
                    accessibilityLabel="Cambiar foto de perfil"
                  >
                    {p.subiendoFoto ? <ActivityIndicator size="small" color={MINIMAL.tenue} /> : null}
                    <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>{p.subiendoFoto ? 'Subiendo foto…' : 'Cambiar foto'}</TextoMinimal>
                  </Pressable>
                ) : null}
              </View>
            </View>

            <View style={s.grupos} testID="perfil-lista">
              {grupos.map((grupo, i) => (
                <View key={i} style={s.lista} testID={'perfil-grupo-' + (i + 1)}>
                  {grupo.map((item) => <View key={item.key}>{item.node}</View>)}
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
              {p.cerrandoSesion ? <ActivityIndicator size="small" color={MINIMAL.tenue} /> : null}
              <TextoMinimal size={15} color={MINIMAL.tenue}>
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
  contenido: { paddingHorizontal: 20, paddingTop: 48 },
  marco: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  encabezado: { alignItems: 'center', gap: 18, marginBottom: 40 },
  identidad: { alignItems: 'center', alignSelf: 'stretch', gap: 6 },
  titulo: { letterSpacing: -0.6, textAlign: 'center' },
  detalle: { textAlign: 'center', alignSelf: 'stretch', color: MINIMAL.apagado },
  avatar: { width: 104, height: 104, borderRadius: 52, backgroundColor: MINIMAL.elevado, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imagen: { width: 104, height: 104, borderRadius: 52 },
  avatarBoton: { width: 104, height: 104 },
  editar: {
    marginTop: 12, minHeight: 44, minWidth: 44, paddingHorizontal: 18, borderRadius: 22,
    backgroundColor: MINIMAL.tarjeta, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
  },
  crece: { flex: 1, minWidth: 0 },
  grupos: { gap: 14 },
  lista: { backgroundColor: MINIMAL.tarjeta, borderRadius: 22, overflow: 'hidden', paddingVertical: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 18, paddingVertical: 8 },
  filaInterna: { minHeight: 46, paddingLeft: 50, paddingVertical: 6 },
  interior: { paddingBottom: 4 },
  presionado: { opacity: 0.65 },
  dato: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, paddingHorizontal: 18, paddingLeft: 50, paddingVertical: 9 },
  datoValor: { flexShrink: 1, textAlign: 'right' },
  negocio: { padding: 12, gap: 12 },
  salir: { marginTop: 24, minHeight: 48, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
});
