import React, { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { desplazarAlFoco } from '@/components/v7/desplazarAlFoco';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { useAvisoBreve } from '@/components/estados/avisos';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { formatoCLP, listaPreciosV7, mensajeErrorApi, soloDigitos, vistaPreviaTotal, type RepuestoLista } from '@/services/registroPreciosV7Service';

type Borrador = { servicio: string; categoria: string; minutos: string; mano: string; repuestos: RepuestoLista[]; activo: boolean };
const VACIO: Borrador = { servicio: '', categoria: '', minutos: '', mano: '', repuestos: [], activo: true };

export default function ServicioPrecioV7() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editando = Boolean(id);
  const navigation = useNavigation();
  const { mostrar } = useAvisoBreve();
  const [b, setB] = useState<Borrador>(VACIO);
  const inicial = useRef(JSON.stringify(VACIO));
  const [cargando, setCargando] = useState(editando);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [salida, setSalida] = useState<null | { continuar: () => void }>(null);
  const permitirSalir = useRef(false);
  const [nuevoRep, setNuevoRep] = useState(false);
  const [repNombre, setRepNombre] = useState('');
  const [repPrecio, setRepPrecio] = useState('');

  useEffect(() => {
    if (!id) return;
    listaPreciosV7.obtener(Number(id)).then((sv) => {
      const d: Borrador = {
        servicio: sv.servicio,
        categoria: sv.categoria,
        minutos: sv.duracion_minutos ? String(sv.duracion_minutos) : '',
        mano: String(sv.mano_obra_con_iva),
        repuestos: sv.repuestos,
        activo: sv.activo,
      };
      setB(d);
      inicial.current = JSON.stringify(d);
    }).catch((e) => setError(mensajeErrorApi(e, 'No pudimos cargar el servicio.'))).finally(() => setCargando(false));
  }, [id]);

  const sucio = JSON.stringify(b) !== inicial.current;

  useEffect(() => {
    const sub = navigation.addListener('beforeRemove', (e: { preventDefault: () => void; data: { action: unknown } }) => {
      if (!sucio || permitirSalir.current) return;
      e.preventDefault();
      setSalida({ continuar: () => navigation.dispatch(e.data.action as never) });
    });
    return sub;
  }, [navigation, sucio]);

  const mano = Number(b.mano || 0);
  const previo = useMemo(() => vistaPreviaTotal(mano, b.repuestos), [mano, b.repuestos]);
  const puedeGuardar = b.servicio.trim().length > 1 && mano > 0;

  const salir = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/lista-precios' as never);
  };

  const guardar = async () => {
    if (guardando || !puedeGuardar) return;
    setGuardando(true);
    setError(null);
    const datos = {
      servicio: b.servicio.trim(),
      categoria: b.categoria.trim(),
      duracion_minutos: b.minutos ? Number(b.minutos) : null,
      mano_obra_con_iva: mano,
      repuestos: b.repuestos,
      activo: b.activo,
    };
    try {
      if (editando) await listaPreciosV7.actualizar(Number(id), datos);
      else await listaPreciosV7.crear(datos);
      inicial.current = JSON.stringify(b);
      permitirSalir.current = true;
      mostrar({ texto: 'Guardado' });
      salir();
    } catch (e) {
      setError(mensajeErrorApi(e, 'No pudimos guardar el servicio.'));
    } finally {
      setGuardando(false);
    }
  };

  const agregarRepuesto = () => {
    const precio = Number(repPrecio || 0);
    if (!repNombre.trim() || precio <= 0) return;
    setB((x) => ({ ...x, repuestos: [...x.repuestos, { nombre: repNombre.trim(), cantidad: 1, precio_con_iva: precio }] }));
    setRepNombre('');
    setRepPrecio('');
    setNuevoRep(false);
  };

  return (
    <SafeAreaView style={s.pantalla}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.cabecera}>
          <Pressable onPress={salir} style={s.icono} accessibilityRole="button" accessibilityLabel="Volver" testID="servicio-precio-volver">
            <ChevronLeft size={22} color={MINIMAL.tinta} />
          </Pressable>
          <TextoMinimal size={15} color={MINIMAL.secundario}>Lista de precios</TextoMinimal>
          <View style={s.espacio} />
        </View>
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          <TextoMinimal peso="semi" size={32}>{editando ? 'Editar servicio' : 'Agregar servicio'}</TextoMinimal>
          {!editando ? <TextoMinimal size={15} color={MINIMAL.secundario}>Escribe el servicio y sus precios con IVA. Si falta un precio, no se guarda.</TextoMinimal> : null}
          {cargando ? <TextoMinimal size={14} color={MINIMAL.secundario}>Cargando…</TextoMinimal> : null}
          <View style={s.grupo}>
            <TextoMinimal size={14} color={MINIMAL.secundario}>Servicio</TextoMinimal>
            <TextInput onFocus={desplazarAlFoco} value={b.servicio} onChangeText={(v) => setB({ ...b, servicio: v })} style={s.input} placeholder="Cambio de aceite y filtro" placeholderTextColor="#8E8E95" accessibilityLabel="Servicio" testID="servicio-precio-nombre" />
          </View>
          {!editando ? (
            <View style={s.grupo}>
              <TextoMinimal size={14} color={MINIMAL.secundario}>Categoría</TextoMinimal>
              <TextInput onFocus={desplazarAlFoco} value={b.categoria} onChangeText={(v) => setB({ ...b, categoria: v })} style={s.input} placeholder="Mantención" placeholderTextColor="#8E8E95" accessibilityLabel="Categoría" />
            </View>
          ) : null}
          <View style={s.dos}>
            <View style={[s.grupo, s.flex]}>
              <TextoMinimal size={14} color={MINIMAL.secundario}>Mano de obra</TextoMinimal>
              <TextInput onFocus={desplazarAlFoco} value={b.mano ? formatoCLP(Number(b.mano)) : ''} onChangeText={(v) => setB({ ...b, mano: soloDigitos(v).slice(0, 9) })} keyboardType="number-pad" style={s.input} placeholder="$0" placeholderTextColor="#8E8E95" accessibilityLabel="Mano de obra con IVA" testID="servicio-precio-mano" />
            </View>
            <View style={[s.grupo, s.flex]}>
              <TextoMinimal size={14} color={MINIMAL.secundario}>Tiempo estimado</TextoMinimal>
              <TextInput onFocus={desplazarAlFoco} value={b.minutos ? b.minutos + ' min' : ''} onChangeText={(v) => setB({ ...b, minutos: soloDigitos(v).slice(0, 4) })} keyboardType="number-pad" style={s.input} placeholder="45 min" placeholderTextColor="#8E8E95" accessibilityLabel="Tiempo estimado en minutos" />
            </View>
          </View>
          <View style={s.grupoTitulo}>
            <TextoMinimal peso="semi" size={15}>Repuestos asociados</TextoMinimal>
            <TextoMinimal size={13} color={MINIMAL.secundario}>Precios con IVA</TextoMinimal>
          </View>
          <View style={s.tarjeta}>
            {b.repuestos.map((r, i) => (
              <View key={i} style={[s.fila, s.borde]}>
                <View style={s.flex}>
                  <TextoMinimal size={16}>{r.nombre}</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>{r.cantidad + ' ' + (r.unidad || 'unidad')}</TextoMinimal>
                </View>
                <TextInput
                  value={formatoCLP(r.precio_con_iva)}
                  onChangeText={(v) => setB((x) => ({ ...x, repuestos: x.repuestos.map((y, j) => (j === i ? { ...y, precio_con_iva: Number(soloDigitos(v) || 0) } : y)) }))}
                  keyboardType="number-pad"
                  style={s.precioRep}
                  accessibilityLabel={'Precio de ' + r.nombre}
                />
                <Pressable onPress={() => setB((x) => ({ ...x, repuestos: x.repuestos.filter((_, j) => j !== i) }))} style={s.quitar} accessibilityRole="button" accessibilityLabel={'Quitar ' + r.nombre}>
                  <TextoMinimal size={14} color={MINIMAL.secundario}>Quitar</TextoMinimal>
                </Pressable>
              </View>
            ))}
            {nuevoRep ? (
              <View style={s.nuevo}>
                <TextInput onFocus={desplazarAlFoco} value={repNombre} onChangeText={setRepNombre} placeholder="Nombre del repuesto" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Nombre del repuesto" testID="servicio-precio-rep-nombre" />
                <TextInput onFocus={desplazarAlFoco} value={repPrecio ? formatoCLP(Number(repPrecio)) : ''} onChangeText={(v) => setRepPrecio(soloDigitos(v).slice(0, 9))} keyboardType="number-pad" placeholder="$0" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Precio del repuesto con IVA" testID="servicio-precio-rep-precio" />
                <BotonEnCurso titulo="Asociar" onPress={agregarRepuesto} variante="secundario" deshabilitado={!repNombre.trim() || !Number(repPrecio)} />
              </View>
            ) : (
              <Pressable onPress={() => setNuevoRep(true)} style={s.fila} accessibilityRole="button" testID="servicio-precio-asociar">
                <Plus size={18} color={MINIMAL.tinta} />
                <TextoMinimal size={15}>Asociar repuesto</TextoMinimal>
              </Pressable>
            )}
          </View>
          <View style={s.tarjeta}>
            <View style={s.grupoTitulo}>
              <TextoMinimal peso="semi" size={16}>Precio total</TextoMinimal>
              <TextoMinimal peso="semi" size={24} testID="servicio-precio-total">{formatoCLP(previo.total)}</TextoMinimal>
            </View>
            <TextoMinimal size={13} color={MINIMAL.secundario}>{'IVA 19% incluido · Neto ' + formatoCLP(previo.neto) + ' + IVA ' + formatoCLP(previo.iva)}</TextoMinimal>
          </View>
          <View style={[s.tarjeta, s.fila]}>
            <View style={s.flex}>
              <TextoMinimal size={16}>Servicio activo</TextoMinimal>
              <TextoMinimal size={13} color={MINIMAL.secundario}>Los cambios aplican a cotizaciones nuevas</TextoMinimal>
            </View>
            <Switch value={b.activo} onValueChange={(v) => setB({ ...b, activo: v })} accessibilityLabel="Servicio activo" />
          </View>
          {error ? <TextoMinimal size={14} color="#E58A8A">{error}</TextoMinimal> : null}
        </ScrollView>
        <View style={s.pie}>
          <BotonEnCurso titulo={editando ? 'Guardar cambios' : 'Guardar servicio'} tituloEnCurso="Guardando…" enCurso={guardando} deshabilitado={!puedeGuardar} onPress={() => void guardar()} testID="servicio-precio-guardar" />
        </View>
      </KeyboardAvoidingView>
      <Modal visible={salida !== null} transparent animationType="slide" onRequestClose={() => setSalida(null)}>
        <Pressable style={s.fondoModal} onPress={() => setSalida(null)} accessibilityLabel="Seguir editando" />
        <View style={s.hoja} testID="servicio-precio-sin-guardar">
          <View style={s.asa} />
          <TextoMinimal peso="semi" size={24}>Tienes cambios sin guardar</TextoMinimal>
          <TextoMinimal size={15} color={MINIMAL.secundario}>Si sales ahora, puedes guardar los cambios de este servicio o descartarlos.</TextoMinimal>
          <BotonEnCurso titulo="Guardar cambios" enCurso={guardando} deshabilitado={!puedeGuardar} onPress={() => { setSalida(null); void guardar(); }} />
          <BotonEnCurso titulo="Seguir editando" variante="secundario" onPress={() => setSalida(null)} />
          <Pressable onPress={() => { const c = salida?.continuar; permitirSalir.current = true; setSalida(null); c?.(); }} style={s.descartar} accessibilityRole="button">
            <TextoMinimal peso="semi" size={16}>Descartar cambios</TextoMinimal>
          </Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  espacio: { width: 44, height: 44 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  icono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1C1C1F' },
  contenido: { padding: 20, gap: 16, paddingBottom: 32 },
  grupo: { gap: 8 },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 16, color: MINIMAL.tinta, fontSize: 17, outlineStyle: 'none' as never },
  dos: { flexDirection: 'row', gap: 12 },
  grupoTitulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2E33' },
  precioRep: { width: 104, flexGrow: 0, flexShrink: 0, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 10, color: MINIMAL.tinta, fontSize: 16, textAlign: 'right', outlineStyle: 'none' as never },
  quitar: { minHeight: 44, justifyContent: 'center' },
  nuevo: { gap: 8, paddingVertical: 8 },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  fondoModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  hoja: { backgroundColor: '#1A1A1D', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 12, paddingBottom: 28 },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#4A4A50' },
  descartar: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
