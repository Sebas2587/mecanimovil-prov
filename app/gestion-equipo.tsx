import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  ActivityIndicator,
  Pressable,
  TextInput,
  Modal,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Stack, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import { COLORS, SPACING, BORDERS, withOpacity } from '@/app/design-system/tokens';
import { InstitutionalIcon } from '@/components/ui/InstitutionalIcon';
import {
  Card,
  HostSwitch,
  hostScreenStyles,
  InstitutionalButton,
} from '@/app/design-system/components';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { navigateBack } from '@/utils/navigateBack';
import { showAlertButtons } from '@/utils/platformAlert';
import equipoTallerService, {
  type MiembroTaller,
  type ModalidadTecnico,
  type RolMiembro,
  type CrearMiembroData,
  type PermisosSupervisor,
  type InvitacionMiembroTaller,
} from '@/services/equipoTallerService';
import { useAuth } from '@/context/AuthContext';
import { useEquipoTallerQuery } from '@/hooks/useEquipoTallerQuery';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { MINIMAL, MINIMAL_FUENTE, MINIMAL_ESPACIO as E, MINIMAL_MEDIDA as M, MINIMAL_RADIO as R, MINIMAL_TEXTO as T } from '@/components/minimal/tokens';
import EncabezadoMinimal from '@/components/minimal/EncabezadoMinimal';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { RendimientoEquipoTab } from '@/components/equipo/RendimientoEquipoTab';

type TabEquipo = 'equipo' | 'rendimiento';

const INST = COLORS.institutional;
const I = {
  primary: '#F5F5F7',
  white: '#F5F5F7',
  text: '#F5F5F7',
  muted: '#A1A1A6',
  background: '#0A0A0B',
  danger: '#E58A8A',
  paper: '#141416',
};
const FF = {
  regular: MINIMAL_FUENTE.regular,
  semibold: MINIMAL_FUENTE.semi,
  bold: MINIMAL_FUENTE.negrita,
};

const MODALIDADES: { value: ModalidadTecnico; label: string }[] = [
  { value: 'en_taller', label: 'En taller' },
  { value: 'a_domicilio', label: 'A domicilio' },
  { value: 'ambas', label: 'Ambas' },
];

// Permisos que el mandante puede otorgar al supervisor (manage = crear/editar/eliminar).
const PERMISOS_OPCIONES: { key: keyof PermisosSupervisor; label: string; descripcion: string }[] = [
  { key: 'servicios', label: 'Servicios', descripcion: 'Crear, editar y eliminar servicios' },
  { key: 'mecanicos', label: 'Mecánicos', descripcion: 'Agregar, editar, habilitar y eliminar mecánicos' },
  { key: 'horarios', label: 'Horarios', descripcion: 'Configurar horarios del taller y de cada mecánico' },
  { key: 'agenda', label: 'Agenda y órdenes', descripcion: 'Gestionar la agenda y asignar mecánicos a las órdenes' },
  { key: 'zonas_cobertura', label: 'Zonas de cobertura', descripcion: 'Definir zonas (solo si atienden a domicilio)' },
  { key: 'finanzas', label: 'Finanzas y créditos', descripcion: 'Ver y registrar costos internos de caja, ver finanzas y consumir créditos (no comprar)' },
  { key: 'cotizaciones', label: 'Cotizaciones e historial', descripcion: 'Crear, editar y ver historial de cotizaciones' },
  { key: 'cobros', label: 'Cobros y caja', descripcion: 'Registrar cobros y consultar caja (sin costos internos)' },
];

const DEFAULT_PERMISOS: PermisosSupervisor = {
  servicios: true,
  mecanicos: true,
  horarios: true,
  agenda: true,
  zonas_cobertura: true,
  finanzas: true,
  cotizaciones: true,
  cobros: true,
};

type FormState = {
  id: number | null;
  rol: RolMiembro;
  nombre: string;
  especialidades: number[];
  modalidad_tecnico: ModalidadTecnico;
  username: string;
  password: string;
  email: string;
  tieneAcceso: boolean;
  permisos: PermisosSupervisor;
  fotoUri: string | null;
  fotoUrlExistente: string | null;
  darAccesoApp: boolean;
};

const EMPTY_FORM: FormState = {
  id: null,
  rol: 'mecanico',
  nombre: '',
  especialidades: [],
  modalidad_tecnico: 'en_taller',
  username: '',
  password: '',
  email: '',
  tieneAcceso: false,
  permisos: { ...DEFAULT_PERMISOS },
  fotoUri: null,
  fotoUrlExistente: null,
  darAccesoApp: false,
};

export default function GestionEquipoScreen() {
  const { esSupervisor, puede } = useAuth();
  const [tabActiva, setTabActiva] = useState<TabEquipo>('equipo');
  const inter = useFuenteMinimal();
  const { width: anchoVentana } = useWindowDimensions();
  const [menuMiembro, setMenuMiembro] = useState<MiembroTaller | null>(null);

  const ejecutarAccionMenu = (accion: (m: MiembroTaller) => void) => {
    if (!menuMiembro) return;
    const miembro = menuMiembro;
    setMenuMiembro(null);
    // En iOS, esperar a que se cierre el menú antes de presentar otro modal.
    if (Platform.OS === 'ios') setTimeout(() => accion(miembro), 350);
    else accion(miembro);
  };

  const botonMenu = (m: MiembroTaller) => (
    <TouchableOpacity
      style={styles.menuBoton}
      onPress={() => setMenuMiembro(m)}
      accessibilityRole="button"
      accessibilityLabel={'Más opciones de ' + m.nombre}
      accessibilityState={{ expanded: menuMiembro?.id === m.id }}
    >
      <Text style={styles.menuPuntos}>···</Text>
    </TouchableOpacity>
  );
  const { miembros, categorias, loading, refresh } = useEquipoTallerQuery(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const mecanicos = useMemo(() => miembros.filter((m) => m.rol === 'mecanico'), [miembros]);
  const supervisor = useMemo(() => miembros.find((m) => m.rol === 'supervisor') || null, [miembros]);

  const abrirCrearMecanico = () => {
    setForm({ ...EMPTY_FORM, rol: 'mecanico' });
    setModalVisible(true);
  };


  // Invitaciones por correo
  const [invitaciones, setInvitaciones] = useState<InvitacionMiembroTaller[]>([]);
  const [invModalVisible, setInvModalVisible] = useState(false);
  const [invEmail, setInvEmail] = useState('');
  const [invNombre, setInvNombre] = useState('');
  const [invRol, setInvRol] = useState<'mecanico' | 'supervisor'>('mecanico');
  const [invPermisos, setInvPermisos] = useState<PermisosSupervisor>({ ...DEFAULT_PERMISOS });
  const [invSending, setInvSending] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invBusyId, setInvBusyId] = useState<number | null>(null);

  const cargarInvitaciones = useCallback(async () => {
    if (esSupervisor && !puede('mecanicos')) return;
    try {
      const lista = await equipoTallerService.listarInvitaciones('pendiente');
      setInvitaciones(Array.isArray(lista) ? lista : []);
    } catch {
      // Silencioso si el rol no tiene permiso o endpoint no disponible
    }
  }, [esSupervisor, puede]);

  useEffect(() => {
    void cargarInvitaciones();
  }, [cargarInvitaciones]);

  const abrirModalInvitar = () => {
    setInvEmail('');
    setInvNombre('');
    setInvRol('mecanico');
    setInvPermisos({ ...DEFAULT_PERMISOS });
    setInvError(null);
    setInvModalVisible(true);
  };

  const enviarInvitacion = async () => {
    const cleanEmail = invEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setInvError('Ingresa un correo electrónico válido.');
      return;
    }
    setInvError(null);
    setInvSending(true);
    try {
      await equipoTallerService.crearInvitacion({
        email: cleanEmail,
        nombre: invNombre.trim(),
        rol: esSupervisor ? 'mecanico' : invRol,
        permisos: !esSupervisor && invRol === 'supervisor' ? invPermisos : undefined,
      });
      setInvModalVisible(false);
      await cargarInvitaciones();
    } catch (err: any) {
      const data = err?.response?.data;
      const msg =
        data?.email?.[0] ||
        data?.rol?.[0] ||
        data?.detail ||
        data?.error ||
        'No se pudo enviar la invitación.';
      setInvError(String(msg));
    } finally {
      setInvSending(false);
    }
  };

  const handleReenviarInvitacion = async (inv: InvitacionMiembroTaller) => {
    setInvBusyId(inv.id);
    try {
      await equipoTallerService.reenviarInvitacion(inv.id);
      await cargarInvitaciones();
      Alert.alert('Invitación reenviada', `Se reenvió la invitación a ${inv.email}.`);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail || 'No se pudo reenviar la invitación.');
    } finally {
      setInvBusyId(null);
    }
  };

  const handleRevocarInvitacion = async (inv: InvitacionMiembroTaller) => {
    setInvBusyId(inv.id);
    try {
      await equipoTallerService.revocarInvitacion(inv.id);
      await cargarInvitaciones();
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.detail || 'No se pudo revocar la invitación.');
    } finally {
      setInvBusyId(null);
    }
  };

  const abrirCrearSupervisor = () => {
    setForm({ ...EMPTY_FORM, rol: 'supervisor', permisos: { ...DEFAULT_PERMISOS } });
    setModalVisible(true);
  };

  const abrirEditar = (m: MiembroTaller) => {
    // El supervisor no puede editar mandante ni supervisor (solo mecánicos).
    if (esSupervisor && m.rol !== 'mecanico') {
      return;
    }
    setForm({
      id: m.id,
      rol: m.rol,
      nombre: m.nombre,
      especialidades: m.especialidades || [],
      modalidad_tecnico: m.modalidad_tecnico,
      username: m.usuario_username || '',
      password: '',
      email: m.usuario_email || '',
      tieneAcceso: Boolean(m.tiene_acceso),
      permisos: { ...DEFAULT_PERMISOS, ...(m.permisos || {}) },
      fotoUri: null,
      fotoUrlExistente: m.foto_url || null,
      darAccesoApp: Boolean(m.tiene_acceso),
    });
    setModalVisible(true);
  };

  const togglePermiso = (key: keyof PermisosSupervisor) => {
    setForm((prev) => ({
      ...prev,
      permisos: { ...prev.permisos, [key]: !prev.permisos[key] },
    }));
  };

  const toggleEspecialidad = (id: number) => {
    setForm((prev) => ({
      ...prev,
      especialidades: prev.especialidades.includes(id)
        ? prev.especialidades.filter((e) => e !== id)
        : [...prev.especialidades, id],
    }));
  };

  const seleccionarFotoMecanico = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permiso requerido', 'Necesitamos acceso a tus fotos para subir la imagen del mecánico.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setForm((prev) => ({
          ...prev,
          fotoUri: asset.uri,
          fotoUrlExistente: null,
        }));
      }
    } catch {
      Alert.alert('Error', 'No se pudo seleccionar la foto.');
    }
  };

  const guardar = async () => {
    if (!form.nombre.trim()) {
      Alert.alert('Falta el nombre', 'Ingresa el nombre del miembro.');
      return;
    }
    if (form.rol === 'mecanico' && form.especialidades.length === 0) {
      Alert.alert('Falta especialidad', 'Un mecánico debe tener al menos una especialidad.');
      return;
    }
    if (form.rol === 'supervisor') {
      const creandoAcceso = !form.tieneAcceso;
      if (creandoAcceso && (!form.username.trim() || !form.password.trim())) {
        Alert.alert(
          'Faltan credenciales',
          'El supervisor necesita un usuario y una contraseña para iniciar sesión.',
        );
        return;
      }
    }
    if (form.rol === 'mecanico' && form.darAccesoApp) {
      const creandoAcceso = !form.tieneAcceso;
      if (creandoAcceso && (!form.username.trim() || !form.password.trim())) {
        Alert.alert(
          'Faltan credenciales',
          'Para dar acceso a la app, ingresa usuario y contraseña.',
        );
        return;
      }
    }
    setSaving(true);
    try {
      const payload: CrearMiembroData = {
        rol: form.rol,
        nombre: form.nombre.trim(),
        especialidades: form.especialidades,
        modalidad_tecnico: form.modalidad_tecnico,
      };
      if (form.rol === 'supervisor') {
        payload.permisos = form.permisos;
        if (form.email.trim()) payload.email = form.email.trim();
        // Credenciales: en alta siempre; en edición, solo si se ingresan.
        if (!form.tieneAcceso && form.username.trim()) payload.username = form.username.trim();
        if (form.password.trim()) payload.password = form.password.trim();
      }
      if (form.rol === 'mecanico' && (form.darAccesoApp || form.tieneAcceso)) {
        if (form.email.trim()) payload.email = form.email.trim();
        if (!form.tieneAcceso && form.username.trim()) payload.username = form.username.trim();
        if (form.password.trim()) payload.password = form.password.trim();
      }
      let miembroId = form.id;
      if (form.id) {
        await equipoTallerService.actualizar(form.id, payload);
      } else {
        const creado = await equipoTallerService.crear(payload);
        miembroId = creado.id;
      }
      if (form.rol === 'mecanico' && form.fotoUri && miembroId) {
        await equipoTallerService.subirFoto(miembroId, {
          uri: form.fotoUri,
          type: 'image/jpeg',
          name: `mecanico_${miembroId}.jpg`,
        });
      }
      setModalVisible(false);
      await refresh();
    } catch (error: any) {
      const data = error?.response?.data;
      const detalle =
        data?.username?.[0] ||
        data?.email?.[0] ||
        data?.rol?.[0] ||
        data?.especialidades?.[0] ||
        data?.detail ||
        'No se pudo guardar el miembro.';
      Alert.alert('Error', String(detalle));
    } finally {
      setSaving(false);
    }
  };

  const confirmarEliminar = (m: MiembroTaller) => {
    showAlertButtons('Eliminar', `¿Eliminar a ${m.nombre} del equipo?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await equipoTallerService.eliminar(m.id);
            await refresh();
          } catch {
            Alert.alert('Error', 'No se pudo eliminar.');
          }
        },
      },
    ]);
  };

  const toggleActivo = async (m: MiembroTaller) => {
    try {
      await equipoTallerService.toggleActivo(m);
      await refresh();
    } catch {
      Alert.alert('Error', 'No se pudo cambiar el estado del mecánico.');
    }
  };

  const renderMecanico = (m: MiembroTaller) => (
    <Card key={m.id} elevated padding="host" style={[styles.memberCard, styles.cardOscura, !m.activo && styles.cardInactiva]}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          {m.foto_url ? (
            <Image source={{ uri: m.foto_url }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <InstitutionalIcon name="person" size={22} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
            </View>
          )}
          <View style={{ marginLeft: E.md, flex: 1 }}>
            <Text style={styles.cardTitle}>{m.nombre}</Text>
            <Text style={styles.cardSubtitle}>
              {m.modalidad_tecnico_display}
              {!m.activo ? ' · Deshabilitado' : ''}
            </Text>
          </View>
        </View>
        {botonMenu(m)}
      </View>

      {m.especialidades_detalle?.length > 0 && (
        <View style={styles.chipsRow}>
          {m.especialidades_detalle.map((e) => (
            <View key={e.id} style={styles.chipReadonly}>
              <Text style={styles.chipReadonlyText}>{e.nombre}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.activoRow}>
        <Text style={styles.activoTexto}>Habilitar mecánico</Text>
        <HostSwitch
          value={m.activo}
          onValueChange={() => toggleActivo(m)}
          accessibilityLabel={'Habilitar mecánico: ' + m.nombre}
        />
      </View>
    </Card>
  );

  return (
    <FuenteMinimalContext.Provider value={inter}>
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" />
      <View style={styles.barra}>
        <EncabezadoMinimal title="Equipo del taller" onBack={() => navigateBack('/(tabs)')} />
      </View>

      <View style={styles.tabsWrap}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {([
            { key: 'equipo', label: 'Equipo' },
            { key: 'rendimiento', label: 'Rendimiento' },
          ] as const).map((tab) => {
            const activa = tabActiva === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setTabActiva(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activa }}
                style={({ pressed }) => [styles.tab, activa && styles.tabActiva, pressed && { opacity: 0.78 }]}
              >
                <TextoMinimal peso={activa ? 'medio' : 'regular'} size={14} color={activa ? MINIMAL.tinta : MINIMAL.tenue}>
                  {tab.label}
                </TextoMinimal>
              </Pressable>
            );
          })}
        </View>
      </View>

      {tabActiva === 'rendimiento' ? (
        <RendimientoEquipoTab />
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={I.primary} />
        </View>
      ) : (
        <ScrollView
          style={hostScreenStyles.scroll}
          contentContainerStyle={[hostScreenStyles.scrollInner, styles.contenido]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* Supervisor: solo el mandante designa, edita credenciales y permisos */}
          {!esSupervisor && (
            <>
              <Text accessibilityRole="header" style={styles.seccionTitulo}>Supervisor</Text>
              {supervisor ? (
                <Card elevated padding="host" style={[styles.memberCard, styles.cardOscura]}>
                  <View style={styles.cardHeader}>
                    <View style={styles.cardHeaderLeft}>
                      <View style={styles.avatarPlaceholder}>
                        <InstitutionalIcon name="shield-checkmark" size={22} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
                      </View>
                      <View style={{ marginLeft: E.md, flex: 1 }}>
                        <Text style={styles.cardTitle}>{supervisor.nombre}</Text>
                        <Text style={styles.cardSubtitle}>
                          {supervisor.tiene_acceso && supervisor.usuario_username
                            ? `Inicia sesión como @${supervisor.usuario_username}`
                            : 'Sin acceso configurado'}
                        </Text>
                      </View>
                    </View>
                    {botonMenu(supervisor)}
                  </View>
                  <View style={styles.chipsRow}>
                    {PERMISOS_OPCIONES.filter((o) => supervisor.permisos?.[o.key]).map((o) => (
                      <View key={o.key} style={styles.chipReadonly}>
                        <Text style={styles.chipReadonlyText}>{o.label}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : (
                <TouchableOpacity style={styles.addInline} onPress={abrirCrearSupervisor} accessibilityRole="button" accessibilityLabel="Designar supervisor">

                  <InstitutionalIcon name="add-circle" size={20} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
                  <Text style={styles.addInlineText}>Designar supervisor</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {/* Mecánicos */}
          <View style={styles.sectionHeaderRow}>
            <Text accessibilityRole="header" style={[styles.seccionTitulo, styles.sectionKickerFlush]}>{'Mecánicos (' + mecanicos.length + ')'}</Text>
            {(!esSupervisor || puede('mecanicos')) && (
              <TouchableOpacity style={styles.agregar} onPress={abrirCrearMecanico} accessibilityRole="button" accessibilityLabel="Agregar">
                <InstitutionalIcon name="add-circle" size={16} color={MINIMAL.secundario} strokeWidth={ICON_STROKE_WIDTH} />
                <Text style={styles.agregarTexto}>Agregar</Text>
              </TouchableOpacity>
            )}
          </View>

          {esSupervisor && !puede('mecanicos') ? (
            <Text style={styles.emptyText}>
              No tienes permiso para gestionar mecánicos. Contacta al dueño del taller.
            </Text>
          ) : mecanicos.length === 0 ? (
            <Text style={styles.emptyText}>
              Aún no tienes mecánicos. Agrega uno para asignar servicios automáticamente.
            </Text>
          ) : (
            mecanicos.map(renderMecanico)
          )}

          {(!esSupervisor || puede('mecanicos')) && (
            <View style={styles.invSection}>
              <View style={[styles.sectionHeaderRow, anchoVentana < 480 && styles.invHeaderApilado]}>
                <Text accessibilityRole="header" style={[styles.seccionTitulo, styles.sectionKickerFlush, anchoVentana < 480 && styles.invTituloApilado]}>
                  Invitaciones pendientes ({invitaciones.length})
                </Text>
                <TouchableOpacity
                  style={styles.agregar}
                  onPress={abrirModalInvitar}
                  accessibilityRole="button"
                  accessibilityLabel="Invitar por correo"
                >
                  <InstitutionalIcon name="mail" size={16} color={MINIMAL.secundario} strokeWidth={ICON_STROKE_WIDTH} />
                  <Text style={styles.agregarTexto}>Invitar por correo</Text>
                </TouchableOpacity>
              </View>

              {invitaciones.length === 0 ? (
                <Text style={styles.emptyText}>
                  No hay invitaciones pendientes. Invita a un mecánico o supervisor por correo.
                </Text>
              ) : (
                invitaciones.map((inv) => {
                  const busy = invBusyId === inv.id;
                  const ini = (inv.nombre || inv.email).slice(0, 2).toUpperCase();
                  return (
                    <Card key={inv.id} style={[styles.memberCard, styles.cardOscura]}>
                      <View style={styles.cardHeader}>
                        <View style={styles.cardHeaderLeft}>
                          <View style={styles.avatarPlaceholder}>
                            <Text style={styles.invAvatarText}>{ini}</Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: E.md }}>
                            <Text style={styles.cardTitle} numberOfLines={1}>
                              {inv.nombre || inv.email}
                            </Text>
                            <Text style={styles.cardSubtitle} numberOfLines={1}>
                              {inv.email} · Pendiente
                            </Text>
                          </View>
                        </View>
                        <View style={styles.chipReadonly}>
                          <Text style={styles.chipReadonlyText}>
                            {inv.rol === 'supervisor' ? 'Supervisor' : 'Mecánico'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.invActions}>
                        <TouchableOpacity
                          style={[styles.invActionBtn, busy && { opacity: 0.5 }]}
                          disabled={busy}
                          onPress={() => handleReenviarInvitacion(inv)}
                          accessibilityRole="button"
                          accessibilityLabel={`Reenviar invitación a ${inv.email}`}
                        >
                          <Text style={styles.invActionText}>Reenviar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.invActionBtn, styles.invActionDanger, busy && { opacity: 0.5 }]}
                          disabled={busy}
                          onPress={() => handleRevocarInvitacion(inv)}
                          accessibilityRole="button"
                          accessibilityLabel={`Revocar invitación a ${inv.email}`}
                        >
                          <Text style={[styles.invActionText, { color: I.danger }]}>Revocar</Text>
                        </TouchableOpacity>
                      </View>
                    </Card>
                  );
                })
              )}
            </View>
          )}
        </ScrollView>
      )}

      <Modal visible={menuMiembro !== null} transparent animationType="fade" onRequestClose={() => setMenuMiembro(null)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.menuBackdrop} onPress={() => setMenuMiembro(null)} accessibilityRole="button" accessibilityLabel="Cerrar menú" />
          <View style={styles.menuHoja} accessibilityViewIsModal>
            <Text style={styles.modalTitle}>{menuMiembro?.nombre}</Text>
            {menuMiembro?.rol !== 'supervisor' && (
              <TouchableOpacity style={styles.menuOpcion} accessibilityRole="button" onPress={() => ejecutarAccionMenu((m) => router.push('/configuracion-horarios?miembroId=' + m.id))}>
                <InstitutionalIcon name="schedule" size={18} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
                <Text style={styles.menuTexto}>Horarios</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.menuOpcion} accessibilityRole="button" onPress={() => ejecutarAccionMenu(abrirEditar)}>
              <InstitutionalIcon name="create" size={18} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
              <Text style={styles.menuTexto}>Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuOpcion} accessibilityRole="button" onPress={() => ejecutarAccionMenu(confirmarEliminar)}>
              <InstitutionalIcon name="trash" size={18} color={I.danger} strokeWidth={ICON_STROKE_WIDTH} />
              <Text style={[styles.menuTexto, { color: I.danger }]}>Eliminar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuOpcion} accessibilityRole="button" onPress={() => setMenuMiembro(null)}>
              <Text style={[styles.menuTexto, { color: I.muted }]}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Modal de formulario */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setModalVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar"
          />
          <View style={styles.modalCard} pointerEvents="auto">
            <Text style={styles.modalTitle}>
              {form.id ? 'Editar' : 'Agregar'} {form.rol === 'supervisor' ? 'supervisor' : 'mecánico'}
            </Text>

            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput
                style={styles.input}
                value={form.nombre}
                onChangeText={(t) => setForm((p) => ({ ...p, nombre: t }))}
                placeholder="Nombre del miembro"
                placeholderTextColor={I.muted}
              />

              {form.rol === 'supervisor' && (
                <>
                  <Text style={styles.sectionMini}>Acceso del supervisor</Text>
                  <Text style={styles.helperText}>
                    {form.tieneAcceso
                      ? 'Este supervisor ya tiene acceso. Cambia la contraseña solo si quieres reemplazarla.'
                      : 'Crea un usuario y contraseña para que el supervisor inicie sesión.'}
                  </Text>

                  <Text style={styles.label}>Usuario</Text>
                  <TextInput
                    style={[styles.input, form.tieneAcceso && styles.inputDisabled]}
                    value={form.username}
                    onChangeText={(t) => setForm((p) => ({ ...p, username: t }))}
                    placeholder="usuario.supervisor"
                    placeholderTextColor={I.muted}
                    autoCapitalize="none"
                    editable={!form.tieneAcceso}
                  />

                  <Text style={styles.label}>Correo (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    value={form.email}
                    onChangeText={(t) => setForm((p) => ({ ...p, email: t }))}
                    placeholder="correo@ejemplo.com"
                    placeholderTextColor={I.muted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />

                  <Text style={styles.label}>{form.tieneAcceso ? 'Nueva contraseña' : 'Contraseña'}</Text>
                  <TextInput
                    style={styles.input}
                    value={form.password}
                    onChangeText={(t) => setForm((p) => ({ ...p, password: t }))}
                    placeholder={form.tieneAcceso ? 'Dejar en blanco para no cambiar' : 'Contraseña de acceso'}
                    placeholderTextColor={I.muted}
                    secureTextEntry
                    autoCapitalize="none"
                  />

                  <Text style={styles.sectionMini}>Permisos</Text>
                  <Text style={styles.helperText}>
                    Elige qué puede gestionar. No tendrá acceso a suscripción, Mercado Pago ni al perfil del taller.
                  </Text>
                  {PERMISOS_OPCIONES.map((opcion) => (
                    <View key={opcion.key} style={styles.permRow}>
                      <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                        <Text style={styles.permLabel}>{opcion.label}</Text>
                        <Text style={styles.permDesc}>{opcion.descripcion}</Text>
                      </View>
                      <HostSwitch
                        value={Boolean(form.permisos[opcion.key])}
                        onValueChange={() => togglePermiso(opcion.key)}
                      />
                    </View>
                  ))}
                </>
              )}

              {form.rol === 'mecanico' && (
                <>
                  <View style={styles.permRow}>
                    <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                      <Text style={styles.permLabel}>Dar acceso a la app</Text>
                      <Text style={styles.permDesc}>
                        Permite que el mecánico inicie sesión y vea sus órdenes asignadas.
                      </Text>
                    </View>
                    <HostSwitch
                      value={form.darAccesoApp || form.tieneAcceso}
                      onValueChange={(value) => setForm((p) => ({ ...p, darAccesoApp: value }))}
                    />
                  </View>

                  {(form.darAccesoApp || form.tieneAcceso) && (
                    <>
                      <Text style={styles.sectionMini}>Acceso del mecánico</Text>
                      <Text style={styles.helperText}>
                        {form.tieneAcceso
                          ? 'Este mecánico ya tiene acceso. Cambia la contraseña solo si quieres reemplazarla.'
                          : 'Crea un usuario y contraseña para que el mecánico inicie sesión.'}
                      </Text>

                      <Text style={styles.label}>Usuario</Text>
                      <TextInput
                        style={[styles.input, form.tieneAcceso && styles.inputDisabled]}
                        value={form.username}
                        onChangeText={(t) => setForm((p) => ({ ...p, username: t }))}
                        placeholder="usuario.mecanico"
                        placeholderTextColor={I.muted}
                        autoCapitalize="none"
                        editable={!form.tieneAcceso}
                      />

                      <Text style={styles.label}>Correo (opcional)</Text>
                      <TextInput
                        style={styles.input}
                        value={form.email}
                        onChangeText={(t) => setForm((p) => ({ ...p, email: t }))}
                        placeholder="correo@ejemplo.com"
                        placeholderTextColor={I.muted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />

                      <Text style={styles.label}>{form.tieneAcceso ? 'Nueva contraseña' : 'Contraseña'}</Text>
                      <TextInput
                        style={styles.input}
                        value={form.password}
                        onChangeText={(t) => setForm((p) => ({ ...p, password: t }))}
                        placeholder={form.tieneAcceso ? 'Dejar en blanco para no cambiar' : 'Contraseña de acceso'}
                        placeholderTextColor={I.muted}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </>
                  )}

                  <Text style={styles.label}>Foto de perfil</Text>
                  <View style={styles.fotoRow}>
                    {form.fotoUri || form.fotoUrlExistente ? (
                      <Image
                        source={{ uri: form.fotoUri || form.fotoUrlExistente || undefined }}
                        style={styles.fotoPreview}
                      />
                    ) : (
                      <View style={styles.fotoPreviewPlaceholder}>
                        <InstitutionalIcon name="person" size={28} color={I.muted} strokeWidth={ICON_STROKE_WIDTH} />
                      </View>
                    )}
                    <TouchableOpacity style={styles.fotoPickerBtn} onPress={seleccionarFotoMecanico}>
                      <InstitutionalIcon name="camera" size={18} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
                      <Text style={styles.fotoPickerText}>
                        {form.fotoUri || form.fotoUrlExistente ? 'Cambiar foto' : 'Agregar foto'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.label}>Modalidad de atención</Text>
                  <View style={styles.chipsRow}>
                    {MODALIDADES.map((mod) => {
                      const sel = form.modalidad_tecnico === mod.value;
                      return (
                        <TouchableOpacity
                          key={mod.value}
                          style={[styles.chip, sel && styles.chipSelected]}
                          onPress={() => setForm((p) => ({ ...p, modalidad_tecnico: mod.value }))}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                        >
                          <Text style={[styles.chipText, sel && styles.chipTextSelected]}>{mod.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.label}>Especialidades</Text>
                  <View style={styles.chipsRow}>
                    {categorias.map((cat) => {
                      const sel = form.especialidades.includes(cat.id);
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[styles.chip, sel && styles.chipSelected]}
                          onPress={() => toggleEspecialidad(cat.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: sel }}
                        >
                          <Text style={[styles.chipText, sel && styles.chipTextSelected]}>{cat.nombre}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                disabled={saving}
                accessibilityRole="button"
                style={[styles.modalBtn, styles.modalCancelar]}
              >
                <Text style={styles.modalCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardar}
                disabled={saving || !form.nombre.trim()}
                accessibilityRole="button"
                testID="equipo-guardar-cta"
                style={[styles.modalBtn, styles.modalGuardar, (saving || !form.nombre.trim()) && { opacity: 0.45 }]}
              >
                <Text style={styles.modalGuardarTexto}>{saving ? 'Guardando…' : 'Guardar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de invitar por correo */}
      <Modal visible={invModalVisible} animationType="slide" transparent onRequestClose={() => setInvModalVisible(false)}>
        <View style={styles.modalOverlay} pointerEvents="box-none">
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setInvModalVisible(false)}
            accessibilityRole="button"
            accessibilityLabel="Cerrar invitación"
          />
          <View style={styles.modalCard} pointerEvents="auto">
            <Text style={styles.modalTitle}>Invitar por correo</Text>
            <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
              {invError ? (
                <View style={styles.invErrorBox}>
                  <Text style={styles.invErrorText}>{invError}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Correo electrónico</Text>
              <TextInput
                style={styles.input}
                value={invEmail}
                onChangeText={(v) => { setInvEmail(v); setInvError(null); }}
                placeholder="matias@example.com"
                placeholderTextColor={MINIMAL.apagado}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                accessibilityLabel="Correo electrónico del invitado"
              />

              <Text style={styles.label}>Nombre (opcional)</Text>
              <TextInput
                style={styles.input}
                value={invNombre}
                onChangeText={setInvNombre}
                placeholder="Ej. Matías Soto"
                placeholderTextColor={MINIMAL.apagado}
                accessibilityLabel="Nombre del invitado"
              />

              {!esSupervisor && (
                <>
                  <Text style={styles.label}>Rol en el taller</Text>
                  <View style={styles.invRoleRow}>
                    <TouchableOpacity
                      style={[styles.chip, invRol === 'mecanico' && styles.chipSelected]}
                      onPress={() => setInvRol('mecanico')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: invRol === 'mecanico' }}
                    >
                      <Text style={[styles.chipText, invRol === 'mecanico' && styles.chipTextSelected]}>Mecánico</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.chip, invRol === 'supervisor' && styles.chipSelected]}
                      onPress={() => setInvRol('supervisor')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: invRol === 'supervisor' }}
                    >
                      <Text style={[styles.chipText, invRol === 'supervisor' && styles.chipTextSelected]}>Supervisor</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {invRol === 'mecanico' ? (
                <Text style={styles.helperText}>
                  Entrará como mecánico y verá solo sus trabajos asignados.
                </Text>
              ) : !esSupervisor ? (
                <View style={{ marginTop: E.md }}>
                  <Text style={styles.label}>Permisos del supervisor</Text>
                  {PERMISOS_OPCIONES.map((op) => (
                    <View key={op.key} style={styles.permRow}>
                      <View style={{ flex: 1, paddingRight: E.md }}>
                        <Text style={styles.permLabel}>{op.label}</Text>
                        <Text style={styles.permDesc}>{op.descripcion}</Text>
                      </View>
                      <HostSwitch
                        value={Boolean(invPermisos[op.key])}
                        onValueChange={(val) =>
                          setInvPermisos((prev) => ({ ...prev, [op.key]: val }))
                        }
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalCancelar]}
                onPress={() => setInvModalVisible(false)}
                accessibilityRole="button"
              >
                <Text style={styles.modalCancelarTexto}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalGuardar, invSending && { opacity: 0.6 }]}
                onPress={enviarInvitacion}
                disabled={invSending}
                accessibilityRole="button"
              >
                {invSending ? (
                  <ActivityIndicator color="#0A0A0B" />
                ) : (
                  <Text style={styles.modalGuardarTexto}>Enviar invitación</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
    </FuenteMinimalContext.Provider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0A0A0B' },
  barra: { width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center', paddingHorizontal: E.margen, paddingTop: E.md },
  volver: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#141416' },
  barraTitulo: { color: '#F5F5F7', fontSize: 17, fontFamily: FF.semibold },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabsWrap: { width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center', paddingHorizontal: E.margen, paddingBottom: E.sm },
  sectionHeaderRow: { marginTop: E.entreSecciones, marginBottom: E.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: E.sm },
  sectionKickerFlush: { flex: 1, marginTop: 0, marginBottom: 0 },
  seccionTitulo: { ...T.seccion, marginTop: 0, marginBottom: E.md },
  tabs: { flexDirection: 'row', backgroundColor: MINIMAL.tarjeta, borderRadius: R.control, padding: E.xs, gap: E.xs, marginBottom: E.sm },
  tab: { flex: 1, minHeight: M.controlMinimo, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: E.sm },
  tabActiva: { backgroundColor: MINIMAL.accionSecundaria },
  activoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: E.md, minHeight: M.controlMinimo, marginTop: E.lg, paddingTop: E.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: MINIMAL.borde },
  activoTexto: { ...T.cuerpo, flex: 1, color: MINIMAL.tintaSuave },
  menuBoton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  menuPuntos: { color: MINIMAL.tinta, fontSize: 24, lineHeight: 26, fontFamily: FF.semibold },
  menuBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.65)' },
  menuHoja: { width: '100%', maxWidth: 640, alignSelf: 'center', backgroundColor: MINIMAL.tarjeta, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 32, zIndex: 1 },
  menuOpcion: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  menuTexto: { color: MINIMAL.tinta, fontSize: 16, fontFamily: FF.regular },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: I.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDERS.radius.md,
    marginTop: SPACING.md,
  },
  addBtnText: { color: I.white, fontFamily: FF.semibold, marginLeft: 4 },
  addInline: { flexDirection: 'row', alignItems: 'center', gap: E.md, minHeight: 72, padding: E.xl, borderRadius: R.tarjeta, backgroundColor: MINIMAL.tarjeta },
  addInlineText: { ...T.cuerpo, color: MINIMAL.tintaSuave, flex: 1 },
  memberCard: { marginBottom: E.lg },
  cardOscura: { backgroundColor: MINIMAL.tarjeta, borderWidth: 0, borderRadius: R.tarjeta, padding: E.xl },
  cardInactiva: { opacity: 0.6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: E.sm },
  cardHeaderLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: withOpacity(I.primary, 0.08),
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: withOpacity(I.primary, 0.08),
    alignItems: 'center',
    justifyContent: 'center',
  },
  fotoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  fotoPreview: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: withOpacity(I.text, 0.06),
  },
  fotoPreviewPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: withOpacity(I.text, 0.06),
    alignItems: 'center',
    justifyContent: 'center',
  },
  fotoPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDERS.radius.md,
    borderWidth: 1,
    borderColor: withOpacity(I.primary, 0.35),
  },
  fotoPickerText: { color: I.primary, fontFamily: FF.semibold, marginLeft: 6, fontSize: 13 },
  cardTitle: { ...T.seccion },
  cardSubtitle: { ...T.secundario, marginTop: E.xs },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: E.sm, marginTop: E.lg, paddingLeft: 56 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: BORDERS.radius.full,
    borderWidth: 1,
    borderColor: withOpacity(I.primary, 0.4),
    marginRight: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  chipSelected: { backgroundColor: I.primary, borderColor: I.primary },
  chipText: { color: I.primary, fontFamily: FF.regular, fontSize: 13 },
  chipTextSelected: { color: '#0A0A0B', fontFamily: FF.semibold },
  chipReadonly: { paddingHorizontal: E.md, paddingVertical: E.xs, borderRadius: R.pildora, backgroundColor: MINIMAL.elevado },
  chipReadonlyText: { ...T.secundario, color: MINIMAL.secundario },
  sectionMini: { ...T.seccion, marginTop: E.xxxl, marginBottom: E.sm },
  helperText: { ...T.secundario, marginBottom: E.sm },
  inputDisabled: { backgroundColor: withOpacity(I.text, 0.05), color: I.muted },
  permRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: E.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: MINIMAL.borde },
  permLabel: { ...T.cuerpo },
  permDesc: { ...T.secundario, marginTop: E.xs },
  emptyText: { ...T.cuerpo, color: MINIMAL.tenue, paddingVertical: E.lg },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  modalCard: { width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center', backgroundColor: MINIMAL.tarjeta, borderTopLeftRadius: R.tarjeta, borderTopRightRadius: R.tarjeta, padding: E.xl, zIndex: 1 },
  modalTitle: { ...T.seccion, marginBottom: E.lg },
  label: { ...T.etiqueta, marginTop: E.xl, marginBottom: E.sm },
  input: { borderWidth: 1, borderColor: MINIMAL.bordeChip, borderRadius: R.control, paddingHorizontal: E.lg, paddingVertical: E.md, minHeight: M.control, fontSize: T.cuerpo.fontSize, fontFamily: FF.regular, color: MINIMAL.tinta, backgroundColor: MINIMAL.elevado },
  agregar: { minHeight: M.controlMinimo, paddingHorizontal: E.md, borderRadius: R.pildora, backgroundColor: MINIMAL.elevado, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: E.xs },
  agregarTexto: { ...T.etiqueta, color: MINIMAL.tintaSuave },
  modalActions: { flexDirection: 'row', marginTop: E.xxl, gap: E.md },
  modalBtn: { flex: 1, minHeight: M.control, borderRadius: R.pildora, alignItems: 'center', justifyContent: 'center' },
  modalCancelar: { backgroundColor: '#1F1F23' },
  modalCancelarTexto: { color: '#F5F5F7', fontSize: 16, fontFamily: FF.semibold },
  modalGuardar: { backgroundColor: '#F5F5F7' },
  modalGuardarTexto: { color: '#0A0A0B', fontSize: 16, fontFamily: FF.semibold },
  modalBtnGhost: { marginRight: SPACING.sm, backgroundColor: withOpacity(I.text, 0.06) },
  modalBtnGhostText: { color: I.text, fontFamily: FF.semibold },
  modalBtnPrimary: { backgroundColor: I.primary },
  modalBtnPrimaryText: { color: I.white, fontFamily: FF.semibold },
  invSection: { marginTop: 0 },
  invHeaderApilado: { flexDirection: 'column', alignItems: 'flex-start', gap: E.md },
  invTituloApilado: { flex: 0 },
  invAvatarText: { color: MINIMAL.secundario, fontFamily: FF.semibold, fontSize: 13 },
  invActions: { flexDirection: 'row', gap: E.sm, marginTop: E.lg },
  invActionBtn: { flex: 1, minHeight: M.controlMinimo, borderRadius: R.pildora, backgroundColor: MINIMAL.elevado, alignItems: 'center', justifyContent: 'center', paddingHorizontal: E.md },
  invActionDanger: { borderWidth: 1, borderColor: 'rgba(229, 138, 138, 0.25)' },
  invActionText: { color: MINIMAL.tinta, fontFamily: FF.semibold, fontSize: 14 },
  invRoleRow: { flexDirection: 'row', gap: E.sm, marginBottom: E.md },
  invErrorBox: { backgroundColor: 'rgba(229, 138, 138, 0.14)', borderRadius: R.control, padding: E.md, marginBottom: E.md },
  invErrorText: { color: I.danger, fontSize: 14, fontFamily: FF.regular },
  contenido: { width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center', paddingHorizontal: E.margen, paddingTop: E.xxl, paddingBottom: E.entreSecciones },
});
