import React, { useEffect, useState } from 'react';
import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Lock } from 'lucide-react-native';
import equipoTallerService, {
  type DetalleInvitacionPublica,
} from '@/services/equipoTallerService';
import { useAuth } from '@/context/AuthContext';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import {
  MINIMAL,
  MINIMAL_ESPACIO as E,
  MINIMAL_ESTADO,
  MINIMAL_FUENTE,
  MINIMAL_MEDIDA as M,
  MINIMAL_RADIO as R,
} from '@/components/minimal/tokens';

const webCursor = Platform.OS === 'web' ? ({ cursor: 'pointer' } as const) : null;
const sinContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export default function AceptarInvitacionScreen() {
  const router = useRouter();
  const inter = useFuenteMinimal();
  const { applyDirectSession, isAuthenticated, usuario } = useAuth();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = typeof params.token === 'string' ? params.token : '';

  const [loading, setLoading] = useState(true);
  const [detalle, setDetalle] = useState<DetalleInvitacionPublica | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [aceptada, setAceptada] = useState(false);

  useEffect(() => {
    let active = true;
    const cargar = async () => {
      if (!token) {
        setError('El enlace de invitación no incluye un token válido.');
        setLoading(false);
        return;
      }
      try {
        const res = await equipoTallerService.validarInvitacion(token);
        if (!active) return;
        setDetalle(res);
        setNombre(res.nombre || '');
      } catch (err: any) {
        if (!active) return;
        const data = err?.response?.data;
        const msg =
          data?.token?.[0] ||
          data?.detail ||
          'La invitación no es válida, fue revocada o expiró.';
        setError(String(msg));
      } finally {
        if (active) setLoading(false);
      }
    };
    void cargar();
    return () => {
      active = false;
    };
  }, [token]);

  const cuentaExistente = Boolean(detalle && !detalle.requiere_crear_cuenta);
  const correoSesion = String(usuario?.email || '').trim().toLowerCase();
  const correoInvitacion = String(detalle?.email || '').trim().toLowerCase();
  const sesionCoincide = Boolean(isAuthenticated && correoSesion && correoSesion === correoInvitacion);
  const debeIniciarSesion = cuentaExistente && !sesionCoincide;

  const handleAceptar = async () => {
    if (!detalle || submitting) return;
    if (debeIniciarSesion) {
      router.push('/(auth)/login');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await equipoTallerService.aceptarInvitacion({
        token,
        nombre: nombre.trim() || detalle.nombre || undefined,
      });
      await applyDirectSession({ token: res.token, user: res.user });
      setAceptada(true);
    } catch (err: any) {
      const data = err?.response?.data;
      const msg =
        data?.token?.[0] ||
        data?.email?.[0] ||
        data?.detail ||
        'No se pudo aceptar la invitación.';
      setError(String(msg));
    } finally {
      setSubmitting(false);
    }
  };

  const esMecanico = detalle?.rol === 'mecanico';
  const rolEtiqueta = esMecanico ? 'Mecánico' : 'Supervisor';
  // Solo accesos que existen hoy en la app para ese rol y esos permisos.
  const permisosSupervisor: { key: keyof NonNullable<DetalleInvitacionPublica['permisos']>; titulo: string }[] = [
    { key: 'servicios', titulo: 'Servicios del taller' },
    { key: 'mecanicos', titulo: 'Equipo y mecánicos' },
    { key: 'horarios', titulo: 'Horarios' },
    { key: 'agenda', titulo: 'Agenda y órdenes' },
    { key: 'zonas_cobertura', titulo: 'Zonas de cobertura' },
    { key: 'finanzas', titulo: 'Finanzas y créditos' },
    { key: 'cotizaciones', titulo: 'Cotizaciones e historial' },
    { key: 'cobros', titulo: 'Cobros y caja' },
  ];
  const accesos: { titulo: string; detalle?: string }[] = esMecanico
    ? [
        { titulo: 'Tus trabajos asignados', detalle: 'Ver la orden y marcar avances' },
        { titulo: 'Guías de reparación', detalle: 'Consultar y guardar guías' },
      ]
    : permisosSupervisor
        .filter((p) => Boolean(detalle?.permisos?.[p.key]))
        .map((p) => p.key === 'finanzas'
          ? { titulo: p.titulo, detalle: 'Ver y registrar costos internos de caja' }
          : { titulo: p.titulo });
  if (!esMecanico && accesos.length === 0) {
    accesos.push({ titulo: 'Sin permisos de gestión asignados', detalle: 'El administrador puede asignarlos después' });
  }
  const bloqueados: { titulo: string; detalle?: string }[] = esMecanico
    ? [{ titulo: 'Sin acceso a precios ni cobros', detalle: 'El equipo y los ajustes los administra el taller' }]
    : detalle?.permisos?.finanzas === true
      ? [{ titulo: 'Ajustes del taller', detalle: 'Solo el dueño edita los datos del taller' }]
      : [
          { titulo: 'Ajustes del taller', detalle: 'Solo el dueño edita los datos del taller' },
          { titulo: 'Costos internos de caja', detalle: 'Requieren el permiso de finanzas' },
        ];

  return (
    <FuenteMinimalContext.Provider value={inter}>
      <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.contenido}>
            <TextoMinimal size={14} color={MINIMAL.tenue} style={s.kicker}>
              {esMecanico ? 'Mecánico del taller' : 'Equipo del taller'}
            </TextoMinimal>

            {loading ? (
              <View style={s.centro}>
                <ActivityIndicator size="large" color={MINIMAL.tinta} />
                <TextoMinimal size={15} color={MINIMAL.tenue}>Validando invitación…</TextoMinimal>
              </View>
            ) : error && !detalle ? (
              <View style={s.bloque}>
                <TextoMinimal peso="semi" size={28} style={s.titulo}>
                  Invitación no disponible
                </TextoMinimal>
                <TextoMinimal size={15} color={MINIMAL.secundario} style={s.subtitulo}>
                  {error}
                </TextoMinimal>
                <Pressable
                  onPress={() => router.replace('/(auth)/login')}
                  accessibilityRole="button"
                  style={[s.botonBlanco, webCursor]}
                >
                  <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                    Ir al ingreso
                  </TextoMinimal>
                </Pressable>
              </View>
            ) : detalle ? (
              <View style={s.bloque}>
                {aceptada ? (
                  <View style={s.circuloCheck}>
                    <Check size={22} color={MINIMAL.tinta} strokeWidth={2} />
                  </View>
                ) : null}

                <TextoMinimal peso="semi" size={30} style={s.titulo}>
                  {aceptada ? 'Ya eres parte del equipo' : 'Te invitaron al equipo'}
                </TextoMinimal>
                <TextoMinimal size={15} color={MINIMAL.secundario} style={s.subtitulo}>
                  {aceptada
                    ? `${nombre || detalle.nombre || 'Listo'}, aceptaste la invitación a este taller.`
                    : `Revisa los datos y acepta para unirte como ${rolEtiqueta.toLowerCase()}.`}
                </TextoMinimal>

                {error ? (
                  <View style={s.errorBox}>
                    <TextoMinimal size={14} color={MINIMAL_ESTADO.rechazada.texto}>{error}</TextoMinimal>
                  </View>
                ) : null}

                <View style={s.tarjeta}>
                  <View style={s.filaCabecera}>
                    <TextoMinimal peso="semi" size={18} style={{ flex: 1 }}>
                      {detalle.taller_nombre}
                    </TextoMinimal>
                    <View style={s.pill}>
                      <TextoMinimal size={13} color={MINIMAL.secundario}>{rolEtiqueta}</TextoMinimal>
                    </View>
                  </View>
                  <View style={s.filaDato}>
                    <TextoMinimal size={14} color={MINIMAL.tenue}>Tu correo</TextoMinimal>
                    <TextoMinimal peso="medio" size={15}>{detalle.email}</TextoMinimal>
                  </View>
                  <View style={s.filaDato}>
                    <TextoMinimal size={14} color={MINIMAL.tenue}>Administrador</TextoMinimal>
                    <TextoMinimal peso="medio" size={15}>{detalle.administrador_nombre}</TextoMinimal>
                  </View>
                  {detalle.taller_telefono ? (
                    <View style={s.filaDato}>
                      <TextoMinimal size={14} color={MINIMAL.tenue}>Teléfono de contacto</TextoMinimal>
                      <TextoMinimal peso="medio" size={15}>{detalle.taller_telefono}</TextoMinimal>
                    </View>
                  ) : null}
                </View>

                {!aceptada && debeIniciarSesion ? (
                  <View style={s.errorBox}>
                    <TextoMinimal size={14} color={MINIMAL.secundario}>
                      {isAuthenticated
                        ? `Tienes una sesión con otro correo. Inicia sesión con ${detalle.email} para aceptar esta invitación.`
                        : `Este correo ya tiene una cuenta. Inicia sesión con ${detalle.email} y vuelve a abrir este enlace para aceptar.`}
                    </TextoMinimal>
                  </View>
                ) : null}

                {!aceptada && detalle.requiere_crear_cuenta ? (
                  <View style={s.campo}>
                    <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>Tu nombre</TextoMinimal>
                    <TextInput
                      value={nombre}
                      onChangeText={setNombre}
                      placeholder="Ej. Nicolás Reyes"
                      placeholderTextColor={MINIMAL.apagado}
                      accessibilityLabel="Tu nombre"
                      style={[s.input, inter ? { fontFamily: MINIMAL_FUENTE.regular } : null, sinContorno]}
                    />
                  </View>
                ) : null}

                <View style={s.seccionCabecera}>
                  <TextoMinimal peso="medio" size={15}>Tu acceso</TextoMinimal>
                  <TextoMinimal size={14} color={MINIMAL.tenue}>
                    {esMecanico ? 'Limitado' : 'Según permisos'}
                  </TextoMinimal>
                </View>

                <View style={s.tarjetaLista}>
                  {accesos.map((item, idx) => (
                    <View key={item.titulo} style={[s.itemAcceso, idx < accesos.length - 1 || bloqueados.length > 0 ? s.itemBorde : null]}>
                      <Check size={17} color={MINIMAL.tinta} strokeWidth={2} />
                      <View style={{ flex: 1 }}>
                        <TextoMinimal peso="medio" size={15}>{item.titulo}</TextoMinimal>
                        {item.detalle ? (
                          <TextoMinimal size={13} color={MINIMAL.tenue}>{item.detalle}</TextoMinimal>
                        ) : null}
                      </View>
                    </View>
                  ))}
                  {bloqueados.map((item, idx) => (
                    <View key={item.titulo} style={[s.itemAcceso, idx < bloqueados.length - 1 ? s.itemBorde : null]}>
                      <Lock size={17} color={MINIMAL.tenue} strokeWidth={1.8} />
                      <View style={{ flex: 1 }}>
                        <TextoMinimal peso="medio" size={15} color={MINIMAL.secundario}>{item.titulo}</TextoMinimal>
                        {item.detalle ? (
                          <TextoMinimal size={13} color={MINIMAL.tenue}>{item.detalle}</TextoMinimal>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>

                <View style={s.acciones}>
                  {aceptada ? (
                    <Pressable
                      onPress={() => router.replace('/')}
                      accessibilityRole="button"
                      style={[s.botonBlanco, webCursor]}
                    >
                      <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                        Ver mis trabajos
                      </TextoMinimal>
                    </Pressable>
                  ) : (
                    <Pressable
                      onPress={handleAceptar}
                      disabled={submitting}
                      accessibilityRole="button"
                      style={[s.botonBlanco, submitting && { opacity: 0.6 }, webCursor]}
                    >
                      {submitting ? <ActivityIndicator color={MINIMAL.sobreBlanco} /> : null}
                      <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
                        {submitting ? 'Aceptando…' : debeIniciarSesion ? 'Iniciar sesión para aceptar' : 'Aceptar invitación'}
                      </TextoMinimal>
                    </Pressable>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </FuenteMinimalContext.Provider>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: MINIMAL.fondo },
  scroll: { flexGrow: 1, paddingHorizontal: E.margen, paddingVertical: E.xl },
  contenido: { width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center', flexGrow: 1 },
  kicker: { textAlign: 'center', marginBottom: E.xl },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: E.md, paddingVertical: E.xxxl },
  bloque: { flex: 1 },
  circuloCheck: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: E.lg,
  },
  titulo: { lineHeight: 36, marginBottom: E.sm },
  subtitulo: { lineHeight: 22, marginBottom: E.xl },
  errorBox: {
    backgroundColor: MINIMAL_ESTADO.rechazada.fondo,
    borderRadius: R.control,
    padding: E.md,
    marginBottom: E.lg,
  },
  tarjeta: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    padding: E.lg,
    gap: E.md,
    marginBottom: E.xl,
  },
  filaCabecera: { flexDirection: 'row', alignItems: 'center', gap: E.sm },
  pill: {
    paddingHorizontal: E.md,
    paddingVertical: E.xs,
    borderRadius: R.pildora,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
  },
  filaDato: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: E.md },
  campo: { gap: E.sm, marginBottom: E.xl },
  input: {
    minHeight: M.control,
    borderRadius: R.control,
    paddingHorizontal: E.lg,
    paddingVertical: E.md,
    fontSize: 16,
    backgroundColor: MINIMAL.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.bordeChip,
    color: MINIMAL.tinta,
  },
  seccionCabecera: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: E.md,
  },
  tarjetaLista: {
    backgroundColor: MINIMAL.tarjeta,
    borderRadius: R.tarjeta,
    borderWidth: 1,
    borderColor: MINIMAL.borde,
    overflow: 'hidden',
    marginBottom: E.xl,
  },
  itemAcceso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: E.md,
    padding: E.lg,
  },
  itemBorde: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: MINIMAL.borde,
  },
  acciones: { marginTop: 'auto', paddingTop: E.md },
  botonBlanco: {
    minHeight: M.control,
    borderRadius: R.pildora,
    backgroundColor: MINIMAL.blanco,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: E.sm,
    paddingHorizontal: E.xl,
  },
});
