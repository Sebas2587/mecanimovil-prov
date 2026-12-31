import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Check, ChevronLeft, ChevronRight, Mail } from 'lucide-react-native';
import { useAuth } from '@/context/AuthContext';
import { desplazarAlFoco } from '@/components/v7/desplazarAlFoco';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { formatoCLP, mensajeErrorApi, registroV7, soloDigitos, type EstadoRegistro } from '@/services/registroPreciosV7Service';

type Paso = 'correo' | 'codigo' | 'datos' | 'direccion' | 'servicios' | 'listo';
const DIAS = ['Lunes a viernes', 'Sábado', 'Domingo'];
const DIAS_GRUPO = [[0, 1, 2, 3, 4], [5], [6]];
type BloqueHorario = { activo: boolean; inicio: string; fin: string };
const HORARIO_INICIAL: BloqueHorario[] = [
  { activo: true, inicio: '09:00', fin: '18:30' },
  { activo: true, inicio: '09:00', fin: '13:00' },
  { activo: false, inicio: '09:00', fin: '13:00' },
];
// Horas en punto; se conserva la media hora del horario propuesto (18:30) mientras no se cambie.
const HORAS = Array.from({ length: 18 }, (_, i) => String(i + 6).padStart(2, '0') + ':00');
const horaVisible = (h: string) => h.replace(/^0/, '');
const textoBloque = (b: BloqueHorario) => (b.activo ? horaVisible(b.inicio) + ' a ' + horaVisible(b.fin) : 'Cerrado');
const aMinutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

function telefonoVisible(digitos: string) {
  const d = digitos.slice(0, 9);
  if (d.length <= 1) return d;
  return d[0] + ' ' + d.slice(1, 5) + (d.length > 5 ? ' ' + d.slice(5) : '');
}

export default function RegistroTallerV7() {
  const { applyDirectSession } = useAuth() as unknown as { applyDirectSession: (s: { token: string; user: unknown }) => Promise<unknown> };
  const [paso, setPaso] = useState<Paso>('correo');
  const [email, setEmail] = useState('');
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [calle, setCalle] = useState('');
  const [comuna, setComuna] = useState('');
  const [ciudad, setCiudad] = useState('Santiago');
  const [horario, setHorario] = useState<BloqueHorario[]>(HORARIO_INICIAL);
  const [editandoHorario, setEditandoHorario] = useState<number | null>(null);
  const [borradorHorario, setBorradorHorario] = useState<BloqueHorario>(HORARIO_INICIAL[0]);
  const [estado, setEstado] = useState<EstadoRegistro | null>(null);
  const [activos, setActivos] = useState<Record<string, boolean>>({ aceite: true, pastillas: true, escaner: true, bateria: true, rotacion: true, alineacion: false });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cuentaExiste, setCuentaExiste] = useState(false);
  const codigoRef = useRef<TextInput>(null);

  const numeroPaso = paso === 'correo' || paso === 'codigo' ? 1 : paso === 'datos' ? 2 : paso === 'direccion' ? 3 : 4;
  const etiquetaPaso = numeroPaso === 1 ? 'Correo' : numeroPaso === 2 ? 'Tu taller' : numeroPaso === 3 ? 'Dirección y horario' : 'Servicios';

  const ejecutar = async (fn: () => Promise<void>) => {
    if (ocupado) return;
    setOcupado(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      const err = e as { response?: { status?: number } };
      if (err.response?.status === 409) setCuentaExiste(true);
      setError(mensajeErrorApi(e, 'No pudimos continuar. Inténtalo de nuevo.'));
    } finally {
      setOcupado(false);
    }
  };

  const volver = () => {
    setError(null);
    if (paso === 'codigo') setPaso('correo');
    else if (paso === 'direccion') setPaso('datos');
    else if (paso === 'servicios') setPaso('direccion');
    else if (paso === 'datos') return;
    else if (router.canGoBack()) router.back();
    else router.replace('/(auth)/login');
  };

  const enviarCodigo = () => ejecutar(async () => {
    setCuentaExiste(false);
    await registroV7.solicitarCodigo(email.trim().toLowerCase());
    setCodigo('');
    setPaso('codigo');
  });
  const verificar = () => ejecutar(async () => {
    const sesion = await registroV7.verificarCodigo(email.trim().toLowerCase(), codigo);
    await applyDirectSession({ token: sesion.token, user: sesion.user });
    setEstado(await registroV7.obtener());
    setPaso('datos');
  });
  const guardarDatos = () => ejecutar(async () => {
    setEstado(await registroV7.guardar({ nombre: nombre.trim(), telefono }));
    setPaso('direccion');
  });
  const guardarDireccion = () => ejecutar(async () => {
    const horarios = horario.flatMap((b, i) => DIAS_GRUPO[i].map((dia) => ({ dia_semana: dia, activo: b.activo, hora_inicio: b.inicio, hora_fin: b.fin })));
    setEstado(await registroV7.guardar({ calle: calle.trim(), comuna: comuna.trim(), ciudad: ciudad.trim(), horarios }));
    setPaso('servicios');
  });
  const crearTaller = () => ejecutar(async () => {
    setEstado(await registroV7.completar(Object.keys(activos).filter((k) => activos[k])));
    setPaso('listo');
  });

  useEffect(() => {
    if (paso === 'codigo') setTimeout(() => codigoRef.current?.focus(), 300);
  }, [paso]);

  const prearmados = estado?.servicios_prearmados ?? [];
  const cantidadActivos = useMemo(() => prearmados.filter((s) => activos[s.clave]).length, [prearmados, activos]);

  const campo = (label: string, value: string, onChange: (v: string) => void, placeholder?: string, testID?: string) => (
    <View style={s.grupo}>
      <TextoMinimal size={14} color={MINIMAL.secundario}>{label}</TextoMinimal>
      <TextInput onFocus={desplazarAlFoco} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel={label} testID={testID} />
    </View>
  );

  return (
    <SafeAreaView style={s.pantalla}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {paso !== 'listo' ? (
          <View style={s.cabecera}>
            <Pressable onPress={volver} style={s.volver} accessibilityRole="button" accessibilityLabel="Volver" testID="registro-v7-volver">
              <ChevronLeft size={22} color={MINIMAL.tinta} />
            </Pressable>
            <TextoMinimal size={15} color={MINIMAL.secundario}>Registrar mi taller</TextoMinimal>
            <View style={{ width: 44, height: 44 }} />
          </View>
        ) : null}
        {paso !== 'listo' ? (
          <View style={s.progresoFila}>
            <View style={s.progresoTexto}>
              <TextoMinimal size={13} color={MINIMAL.secundario}>{etiquetaPaso}</TextoMinimal>
              <TextoMinimal size={13} color={MINIMAL.secundario}>{'Paso ' + numeroPaso + ' de 4'}</TextoMinimal>
            </View>
            <View style={s.barra}><View style={[s.barraActiva, { width: (numeroPaso * 25 + '%') as never }]} /></View>
          </View>
        ) : null}
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          {paso === 'correo' ? (
            <>
              <TextoMinimal peso="semi" size={34} style={s.titulo}>{'Registra\ntu taller'}</TextoMinimal>
              <TextoMinimal size={16} color={MINIMAL.secundario} style={s.bajada}>Te toma unos dos minutos. Comienza con el correo que usarás para ingresar.</TextoMinimal>
              <View style={s.grupo}>
                <TextoMinimal size={14} color={MINIMAL.secundario}>Correo electrónico</TextoMinimal>
                <View style={s.inputFila}>
                  <Mail size={18} color={MINIMAL.secundario} />
                  <TextInput onFocus={desplazarAlFoco} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="taller@example.com" placeholderTextColor="#8E8E95" style={s.inputInterno} accessibilityLabel="Correo electrónico" testID="registro-v7-email" />
                </View>
                <TextoMinimal size={13} color={MINIMAL.apagado}>Te enviaremos un código de 6 dígitos. No necesitas crear una contraseña.</TextoMinimal>
              </View>
              <View style={s.tarjeta}>
                <TextoMinimal peso="semi" size={16}>Serás el administrador</TextoMinimal>
                <TextoMinimal size={14} color={MINIMAL.secundario}>Podrás configurar los precios, enviar cotizaciones e invitar a tus mecánicos por correo.</TextoMinimal>
              </View>
            </>
          ) : null}
          {paso === 'codigo' ? (
            <>
              <TextoMinimal peso="semi" size={34} style={s.titulo}>Revisa tu correo</TextoMinimal>
              <TextoMinimal size={16} color={MINIMAL.secundario} style={s.bajada}>Escribe los 6 dígitos para confirmar tu correo.</TextoMinimal>
              <View style={s.enviado}>
                <Mail size={18} color={MINIMAL.secundario} />
                <View style={[s.flex, { flexShrink: 1 }]}>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>Enviado a</TextoMinimal>
                  <TextoMinimal peso="semi" size={15}>{email.trim().toLowerCase()}</TextoMinimal>
                </View>
                <Pressable onPress={() => { setPaso('correo'); setError(null); }} style={s.cambiar} accessibilityRole="button"><TextoMinimal peso="semi" size={15}>Cambiar</TextoMinimal></Pressable>
              </View>
              <Pressable onPress={() => codigoRef.current?.focus()} style={s.digitos} accessibilityLabel="Código de 6 dígitos">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <View key={i} style={[s.digito, codigo.length === i && s.digitoActivo]}>
                    <TextoMinimal peso="semi" size={26}>{codigo[i] ?? ''}</TextoMinimal>
                  </View>
                ))}
                <TextInput onFocus={desplazarAlFoco} ref={codigoRef} value={codigo} onChangeText={(t) => setCodigo(soloDigitos(t).slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} style={s.oculto} testID="registro-v7-codigo" />
              </Pressable>
              <View style={s.reenviar}>
                <TextoMinimal size={14} color={MINIMAL.secundario}>¿No llegó? </TextoMinimal>
                <Pressable onPress={enviarCodigo} accessibilityRole="button" style={s.cambiar}><TextoMinimal peso="semi" size={14}>Reenviar código</TextoMinimal></Pressable>
              </View>
              <TextoMinimal size={13} color={MINIMAL.apagado} style={s.centro}>Revisa también la carpeta de correo no deseado.</TextoMinimal>
            </>
          ) : null}
          {paso === 'datos' ? (
            <>
              <TextoMinimal peso="semi" size={34} style={s.titulo}>{'¿Cómo se llama\ntu taller?'}</TextoMinimal>
              <TextoMinimal size={16} color={MINIMAL.secundario} style={s.bajada}>Estos datos aparecerán en las cotizaciones que envíes.</TextoMinimal>
              <View style={s.verificado}>
                <Check size={16} color={MINIMAL.secundario} />
                <TextoMinimal size={14} style={s.flex}>{email.trim().toLowerCase()}</TextoMinimal>
                <TextoMinimal size={13} color="#7BC47F">Verificado</TextoMinimal>
              </View>
              {campo('Nombre del taller', nombre, setNombre, 'Taller Los Álamos', 'registro-v7-nombre')}
              <View style={s.grupo}>
                <TextoMinimal size={14} color={MINIMAL.secundario}>Teléfono de contacto</TextoMinimal>
                <View style={s.inputFila}>
                  <TextoMinimal size={17} color={MINIMAL.secundario}>+56</TextoMinimal>
                  <View style={s.separador} />
                  <TextInput onFocus={desplazarAlFoco} value={telefonoVisible(telefono)} onChangeText={(t) => setTelefono(soloDigitos(t).slice(0, 9))} keyboardType="phone-pad" placeholder="9 8765 4321" placeholderTextColor="#8E8E95" style={s.inputInterno} accessibilityLabel="Teléfono de contacto" testID="registro-v7-telefono" />
                </View>
                <TextoMinimal size={13} color={MINIMAL.apagado}>Usaremos este número solo como contacto. Para ingresar, siempre usarás tu correo.</TextoMinimal>
              </View>
            </>
          ) : null}
          {paso === 'direccion' ? (
            <>
              <TextoMinimal peso="semi" size={34} style={s.titulo}>Dirección y horario</TextoMinimal>
              {campo('Calle y número', calle, setCalle, 'Av. Vicuña Mackenna 7100', 'registro-v7-calle')}
              <View style={s.dos}>
                <View style={s.flex}>{campo('Comuna', comuna, setComuna, 'La Florida', 'registro-v7-comuna')}</View>
                <View style={s.flex}>{campo('Ciudad', ciudad, setCiudad, undefined, 'registro-v7-ciudad')}</View>
              </View>
              <TextoMinimal size={13} color={MINIMAL.apagado}>Región Metropolitana de Santiago</TextoMinimal>
              <View style={s.progresoTexto}>
                <TextoMinimal peso="semi" size={16}>Horario de atención</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario}>Toca para editar</TextoMinimal>
              </View>
              <View style={s.tarjeta}>
                {DIAS.map((d, i) => (
                  <Pressable key={d} onPress={() => { setBorradorHorario(horario[i]); setEditandoHorario(i); }} style={[s.filaHorario, i < 2 && s.borde]} accessibilityRole="button" accessibilityLabel={'Editar horario de ' + d} testID={'registro-v7-horario-' + i}>
                    <TextoMinimal size={15}>{d}</TextoMinimal>
                    <View style={s.horarioValor}>
                      <TextoMinimal size={15} color={MINIMAL.secundario}>{textoBloque(horario[i])}</TextoMinimal>
                      <ChevronRight size={18} color={MINIMAL.secundario} />
                    </View>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}
          {paso === 'servicios' ? (
            <>
              <TextoMinimal peso="semi" size={34} style={s.titulo}>Elige tus servicios</TextoMinimal>
              <TextoMinimal size={16} color={MINIMAL.secundario} style={s.bajada}>Actívalos con un toque. IVA incluido.</TextoMinimal>
              <View style={s.progresoTexto}>
                <TextoMinimal peso="semi" size={15}>Servicios habituales</TextoMinimal>
                <TextoMinimal size={13} color={MINIMAL.secundario}>{cantidadActivos + ' activos'}</TextoMinimal>
              </View>
              <View style={s.tarjeta}>
                {prearmados.map((srv, i) => {
                  const rep = srv.repuestos.reduce((a, r) => a + r.precio_con_iva * r.cantidad, 0);
                  const total = srv.mano_obra_con_iva + rep;
                  const tiempo = srv.minutos >= 60 ? srv.minutos / 60 + ' h' : srv.minutos + ' min';
                  return (
                    <View key={srv.clave} style={[s.filaHorario, i < prearmados.length - 1 && s.borde]}>
                      <View style={s.flex}>
                        <TextoMinimal size={16}>{srv.nombre}</TextoMinimal>
                        <TextoMinimal size={13} color={MINIMAL.secundario}>{tiempo + ' · ' + (rep ? 'con repuestos' : 'solo mano de obra') + ' · ' + formatoCLP(total)}</TextoMinimal>
                      </View>
                      <Switch value={Boolean(activos[srv.clave])} onValueChange={(v) => setActivos((a) => ({ ...a, [srv.clave]: v }))} accessibilityLabel={srv.nombre} testID={'registro-v7-servicio-' + srv.clave} />
                    </View>
                  );
                })}
              </View>
              <TextoMinimal size={13} color={MINIMAL.apagado}>Revisa los precios en tu lista antes de cotizar. Puedes cambiarlos cuando quieras.</TextoMinimal>
            </>
          ) : null}
          {paso === 'listo' ? (
            <>
              <TextoMinimal size={14} color={MINIMAL.secundario} style={s.centro}>Administrador</TextoMinimal>
              <View style={s.check}><Check size={26} color={MINIMAL.tinta} /></View>
              <TextoMinimal peso="semi" size={32} style={s.titulo}>Tu taller está listo</TextoMinimal>
              <TextoMinimal size={16} color={MINIMAL.secundario} style={s.bajada}>{(estado?.nombre ?? '') + ' ya puede recibir autos y enviar cotizaciones.'}</TextoMinimal>
              <View style={s.tarjeta}>
                <View style={s.progresoTexto}>
                  <TextoMinimal peso="semi" size={17}>{estado?.nombre}</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>Administrador</TextoMinimal>
                </View>
                {([
                  ['Correo', estado?.email ?? ''],
                  ['Teléfono', estado?.telefono ? '+56 ' + telefonoVisible(estado.telefono.replace('+56', '')) : ''],
                  ['Dirección', estado?.direccion ? [estado.direccion.calle, estado.direccion.numero].filter(Boolean).join(' ') : ''],
                  ['Comuna', estado?.direccion ? estado.direccion.comuna + ', ' + estado.direccion.ciudad : ''],
                  ['Horario', horario[0].activo ? 'Lun a vie, ' + textoBloque(horario[0]) : 'Lun a vie, cerrado'],
                ] as [string, string][]).map(([k, v]) => (
                  <View key={k} style={s.filaHorario}>
                    <TextoMinimal size={14} color={MINIMAL.secundario}>{k}</TextoMinimal>
                    <TextoMinimal size={14} style={s.valorFila}>{v}</TextoMinimal>
                  </View>
                ))}
              </View>
              <View style={s.tarjeta}>
                <Pressable onPress={() => router.replace('/lista-precios' as never)} style={[s.filaHorario, s.borde]} accessibilityRole="button" testID="registro-v7-revisar-precios">
                  <View style={s.flex}>
                    <TextoMinimal peso="semi" size={16}>Revisar lista de precios</TextoMinimal>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>{(estado?.servicios_activos ?? 0) + ' servicios activos'}</TextoMinimal>
                  </View>
                </Pressable>
                <Pressable onPress={() => router.push('/equipo-taller' as never)} style={s.filaHorario} accessibilityRole="button">
                  <View style={s.flex}>
                    <TextoMinimal peso="semi" size={16}>Invitar a un mecánico</TextoMinimal>
                    <TextoMinimal size={13} color={MINIMAL.secundario}>Opcional, por correo electrónico</TextoMinimal>
                  </View>
                </Pressable>
              </View>
            </>
          ) : null}
          {error ? <TextoMinimal size={14} color="#E58A8A" testID="registro-v7-error">{error}</TextoMinimal> : null}
          {cuentaExiste ? (
            <Pressable onPress={() => router.replace('/(auth)/login')} style={s.cambiar} accessibilityRole="button" testID="registro-v7-ir-ingresar">
              <TextoMinimal peso="semi" size={15}>Ingresar con este correo</TextoMinimal>
            </Pressable>
          ) : null}
        </ScrollView>
        <View style={s.pie}>
          {paso === 'correo' ? <BotonEnCurso titulo="Enviar código" tituloEnCurso="Enviando…" enCurso={ocupado} deshabilitado={!email.includes('@')} onPress={enviarCodigo} testID="registro-v7-enviar-codigo" /> : null}
          {paso === 'codigo' ? <BotonEnCurso titulo="Verificar y continuar" tituloEnCurso="Verificando…" enCurso={ocupado} deshabilitado={codigo.length !== 6} onPress={verificar} testID="registro-v7-verificar" /> : null}
          {paso === 'datos' ? <BotonEnCurso titulo="Continuar" tituloEnCurso="Guardando…" enCurso={ocupado} deshabilitado={nombre.trim().length < 2 || telefono.length !== 9} onPress={guardarDatos} testID="registro-v7-continuar-datos" /> : null}
          {paso === 'direccion' ? <BotonEnCurso titulo="Continuar" tituloEnCurso="Guardando…" enCurso={ocupado} deshabilitado={!calle.trim() || !comuna.trim()} onPress={guardarDireccion} testID="registro-v7-continuar-direccion" /> : null}
          {paso === 'servicios' ? <BotonEnCurso titulo="Crear taller" tituloEnCurso="Creando…" enCurso={ocupado} onPress={crearTaller} testID="registro-v7-crear" /> : null}
          {paso === 'listo' ? <BotonEnCurso titulo="Crear primera cotización" onPress={() => router.replace('/cotizaciones' as never)} testID="registro-v7-primera-cotizacion" /> : null}
        </View>
      </KeyboardAvoidingView>
          <Modal visible={editandoHorario !== null} transparent animationType="slide" onRequestClose={() => setEditandoHorario(null)}>
        <Pressable style={s.fondoModal} onPress={() => setEditandoHorario(null)} accessibilityLabel="Cerrar" />
        <View style={s.hoja} testID="registro-v7-hoja-horario">
          <View style={s.asa} />
          <TextoMinimal peso="semi" size={22}>{editandoHorario !== null ? DIAS[editandoHorario] : ''}</TextoMinimal>
          <View style={s.filaHorario}>
            <TextoMinimal size={16}>Abierto</TextoMinimal>
            <Switch value={borradorHorario.activo} onValueChange={(v) => setBorradorHorario((b) => ({ ...b, activo: v }))} accessibilityLabel="Abierto" testID="registro-v7-horario-abierto" />
          </View>
          {borradorHorario.activo ? (['inicio', 'fin'] as const).map((campoHora) => {
            const actual = borradorHorario[campoHora];
            const opciones = HORAS.includes(actual) ? HORAS : [...HORAS, actual].sort();
            return (
              <View key={campoHora} style={s.grupo}>
                <TextoMinimal size={14} color={MINIMAL.secundario}>{campoHora === 'inicio' ? 'Abre' : 'Cierra'}</TextoMinimal>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.horas}>
                  {opciones.map((h) => {
                    const sel = h === actual;
                    return (
                      <Pressable key={h} onPress={() => setBorradorHorario((b) => ({ ...b, [campoHora]: h }))} style={[s.hora, sel && s.horaSel]} accessibilityRole="button" accessibilityState={{ selected: sel }} testID={'registro-v7-' + campoHora + '-' + h}>
                        <TextoMinimal size={15} color={sel ? MINIMAL.fondo : MINIMAL.tinta}>{horaVisible(h)}</TextoMinimal>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            );
          }) : null}
          {borradorHorario.activo && aMinutos(borradorHorario.fin) <= aMinutos(borradorHorario.inicio) ? <TextoMinimal size={14} color="#E58A8A">La hora de cierre debe ser posterior a la de apertura.</TextoMinimal> : null}
          <BotonEnCurso titulo="Listo" deshabilitado={borradorHorario.activo && aMinutos(borradorHorario.fin) <= aMinutos(borradorHorario.inicio)} onPress={() => { if (editandoHorario !== null) { const i = editandoHorario; setHorario((h) => h.map((b, j) => (j === i ? borradorHorario : b))); } setEditandoHorario(null); }} testID="registro-v7-horario-listo" />
        </View>
      </Modal>
</SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  volver: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C1F' },
  progresoFila: { paddingHorizontal: 20, paddingTop: 8 },
  progresoTexto: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  barra: { height: 3, backgroundColor: '#2A2A2E', borderRadius: 2 },
  barraActiva: { height: 3, backgroundColor: MINIMAL.tinta, borderRadius: 2 },
  contenido: { padding: 20, gap: 16, paddingBottom: 32 },
  titulo: { lineHeight: 40 },
  bajada: { lineHeight: 23 },
  grupo: { gap: 8 },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 16, color: MINIMAL.tinta, fontSize: 17, outlineStyle: 'none' as never },
  inputFila: { minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  inputInterno: { flex: 1, outlineStyle: 'none' as never, color: MINIMAL.tinta, fontSize: 17, minHeight: 54 },
  separador: { width: 1, height: 24, backgroundColor: '#3A3A40' },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 6 },
  enviado: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1A1A1D', borderRadius: 16, padding: 14 },
  cambiar: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  digitos: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  digito: { flex: 1, height: 64, borderRadius: 14, backgroundColor: '#1A1A1D', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#1A1A1D' },
  digitoActivo: { borderColor: MINIMAL.tinta },
  oculto: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  reenviar: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  centro: { textAlign: 'center' },
  verificado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dos: { flexDirection: 'row', gap: 12 },
  filaHorario: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 52, gap: 12 },
  valorFila: { flexShrink: 1, textAlign: 'right' },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2E33' },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#1C1C1F', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  horarioValor: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fondoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  hoja: { backgroundColor: '#161618', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28, gap: 14 },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#3A3A40' },
  horas: { gap: 8, paddingVertical: 2 },
  hora: { minWidth: 60, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: '#3A3A40', alignItems: 'center', justifyContent: 'center' },
  horaSel: { backgroundColor: MINIMAL.tinta, borderColor: MINIMAL.tinta },
});
