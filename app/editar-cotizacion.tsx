import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { Minus, Plus, Trash2 } from 'lucide-react-native';
import { CabeceraV7 } from '@/components/v7/CabeceraV7';
import { HojaArrastrable } from '@/components/v7/HojaArrastrable';
import { desplazarAlFoco } from '@/components/v7/desplazarAlFoco';
import { BotonEnCurso } from '@/components/estados/BotonEnCurso';
import { TextoMinimal } from '@/components/minimal/base';
import { MINIMAL } from '@/components/minimal/tokens';
import { borradorV7, type Borrador } from '@/services/borradorEdicionV7';
import { edicionV7, patenteVisible, type ItemEdicion } from '@/services/fichaEdicionV7Service';
import { formatoCLP, mensajeErrorApi, soloDigitos } from '@/services/registroPreciosV7Service';

type Tipo = 'mano_obra' | 'repuesto';
const clave = (t: Tipo): 'mano_obra' | 'repuestos' => (t === 'mano_obra' ? 'mano_obra' : 'repuestos');

export function useBorrador() {
  const [, setN] = useState(0);
  useEffect(() => borradorV7.suscribir(() => setN((n) => n + 1)), []);
  return borradorV7.obtener();
}

export function useSalidaSinGuardar(activo: boolean) {
  const navigation = useNavigation();
  const permitir = useRef(false);
  const [salida, setSalida] = useState<{ continuar: () => void } | null>(null);
  useEffect(() => {
    const sub = navigation.addListener('beforeRemove', (e: { preventDefault: () => void; data: { action: unknown } }) => {
      if (!activo || !borradorV7.sucio() || permitir.current) return;
      e.preventDefault();
      setSalida({ continuar: () => navigation.dispatch(e.data.action as never) });
    });
    return sub;
  }, [navigation, activo]);
  return { salida, setSalida, permitir };
}

export function HojaSinGuardar({ salida, setSalida, permitir, b, onGuardar, guardando }: { salida: { continuar: () => void } | null; setSalida: (v: null) => void; permitir: React.MutableRefObject<boolean>; b: Borrador | null; onGuardar: () => Promise<boolean>; guardando: boolean }) {
  return (
    <HojaArrastrable visible={salida !== null} onCerrar={() => setSalida(null)} testID="edicion-sin-guardar">
      <TextoMinimal peso="semi" size={24}>Tienes cambios sin guardar</TextoMinimal>
      <TextoMinimal size={15} color={MINIMAL.secundario}>{'Si sales ahora, puedes guardar los cambios de la cotización N.º ' + (b?.original.numero ?? '') + ' o descartarlos.'}</TextoMinimal>
      <View style={s.comparar}>
        <View style={s.flex}>
          <TextoMinimal size={13} color={MINIMAL.secundario}>Última versión guardada</TextoMinimal>
          <TextoMinimal peso="semi" size={22}>{formatoCLP(b?.original.calculo.total_con_iva ?? 0)}</TextoMinimal>
        </View>
        <TextoMinimal size={18} color={MINIMAL.secundario}>›</TextoMinimal>
        <View style={s.flex}>
          <TextoMinimal size={13} color={MINIMAL.secundario}>Con tus cambios</TextoMinimal>
          <TextoMinimal peso="semi" size={22}>{b?.calculo ? formatoCLP(b.calculo.total_con_iva) : '—'}</TextoMinimal>
        </View>
      </View>
      <BotonEnCurso titulo="Guardar cambios" tituloEnCurso="Guardando…" enCurso={guardando} deshabilitado={!!borradorV7.invalido()} onPress={() => { void onGuardar().then((ok) => { if (ok && salida) { permitir.current = true; const c = salida.continuar; setSalida(null); c(); } }); }} />
      <BotonEnCurso titulo="Seguir editando" variante="secundario" onPress={() => setSalida(null)} />
      <Pressable onPress={() => { const c = salida?.continuar; permitir.current = true; borradorV7.limpiar(); setSalida(null); c?.(); }} style={s.descartar} accessibilityRole="button">
        <TextoMinimal peso="semi" size={16}>Descartar cambios</TextoMinimal>
      </Pressable>
    </HojaArrastrable>
  );
}

export default function EditarCotizacionV7() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const b = useBorrador();
  const [cargando, setCargando] = useState(!b);
  const [error, setError] = useState<string | null>(null);
  const [agregar, setAgregar] = useState(false);
  const [nuevo, setNuevo] = useState<{ tipo: Tipo; nombre: string; cantidad: string; precio: string }>({ tipo: 'mano_obra', nombre: '', cantidad: '1', precio: '' });
  const listo = !!b && b.id === Number(id);
  const { width: ancho } = useWindowDimensions();
  const { salida, setSalida, permitir } = useSalidaSinGuardar(listo);

  useEffect(() => {
    const n = Number(id);
    if (!n) { setError('Falta la cotización.'); setCargando(false); return; }
    if (borradorV7.obtener()?.id === n) { setCargando(false); return; }
    borradorV7.limpiar();
    edicionV7.obtener(n).then((e) => borradorV7.iniciar(e)).catch((e) => setError(mensajeErrorApi(e, 'No pudimos cargar la cotización.'))).finally(() => setCargando(false));
  }, [id]);

  // Recalcula en vivo con el cálculo definitivo del backend, sin guardar.
  const firma = b ? JSON.stringify(borradorV7.cuerpo()) : '';
  useEffect(() => {
    if (!b || borradorV7.invalido()) return;
    const t = setTimeout(() => {
      edicionV7.calcular(b.id, borradorV7.cuerpo()).then((c) => borradorV7.actualizar({ calculo: c })).catch((e) => { borradorV7.actualizar({ calculo: null }); setError(mensajeErrorApi(e, 'No pudimos recalcular el total.')); });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma]);

  const cambiar = (tipo: Tipo, idx: number, cambio: Partial<ItemEdicion>) => {
    if (!b) return;
    const lista = b[clave(tipo)].map((it, i) => {
      if (i !== idx) return it;
      const n = { ...it, ...cambio };
      n.subtotal_con_iva = n.cantidad * n.precio_unitario_con_iva;
      return n;
    });
    borradorV7.actualizar({ [clave(tipo)]: lista } as Partial<Borrador>);
  };
  const quitar = (tipo: Tipo, idx: number) => {
    if (!b) return;
    borradorV7.actualizar({ quitado: { tipo, item: b[clave(tipo)][idx], indice: idx }, [clave(tipo)]: b[clave(tipo)].filter((_, i) => i !== idx) } as Partial<Borrador>);
  };
  const deshacer = () => {
    if (!b?.quitado) return;
    const { tipo, item, indice } = b.quitado;
    const lista = [...b[clave(tipo)]];
    lista.splice(indice, 0, item);
    borradorV7.actualizar({ [clave(tipo)]: lista, quitado: null } as Partial<Borrador>);
  };
  const agregarItem = () => {
    if (!b) return;
    const cantidad = Number(nuevo.cantidad || 0);
    const precio = Number(nuevo.precio || 0);
    const item: ItemEdicion = { id: 'nuevo-' + Date.now(), tipo: nuevo.tipo, nombre: nuevo.nombre.trim(), cantidad, precio_unitario_con_iva: precio, subtotal_con_iva: cantidad * precio };
    borradorV7.actualizar({ [clave(nuevo.tipo)]: [...b[clave(nuevo.tipo)], item] } as Partial<Borrador>);
    setAgregar(false);
    setNuevo({ tipo: 'mano_obra', nombre: '', cantidad: '1', precio: '' });
  };
  const nuevoRepetido = !!b && [...b.mano_obra, ...b.repuestos].some((i) => i.nombre.trim().toLowerCase() === nuevo.nombre.trim().toLowerCase());
  const nuevoValido = nuevo.nombre.trim().length > 1 && Number(nuevo.cantidad) > 0 && Number(nuevo.precio) > 0 && !nuevoRepetido;

  const grupo = (tipo: Tipo, titulo: string) => {
    if (!b || !b[clave(tipo)].length) return null;
    return (
      <View style={s.tarjeta}>
        <TextoMinimal size={14} color={MINIMAL.secundario}>{titulo}</TextoMinimal>
        {b[clave(tipo)].map((it, idx) => {
          const previo = b.original[clave(tipo)].find((o) => o.id === it.id);
          return (
            <View key={it.id + idx} style={[s.item, idx < b[clave(tipo)].length - 1 && s.borde]}>
              <View style={s.fila}>
                <TextoMinimal peso="semi" size={16} style={s.flex}>{it.nombre}</TextoMinimal>
                <Pressable onPress={() => quitar(tipo, idx)} style={s.iconoChico} accessibilityRole="button" accessibilityLabel={'Quitar ' + it.nombre} testID={'edicion-quitar-' + it.id}>
                  <Trash2 size={18} color={MINIMAL.secundario} />
                </Pressable>
              </View>
              <View style={s.fila}>
                <View style={s.cantidad}>
                  <Pressable onPress={() => cambiar(tipo, idx, { cantidad: Math.max(1, it.cantidad - 1) })} style={s.paso} accessibilityRole="button" accessibilityLabel="Menos"><Minus size={16} color={MINIMAL.tinta} /></Pressable>
                  <TextoMinimal peso="semi" size={16}>{it.cantidad}</TextoMinimal>
                  <Pressable onPress={() => cambiar(tipo, idx, { cantidad: it.cantidad + 1 })} style={s.paso} accessibilityRole="button" accessibilityLabel="Más"><Plus size={16} color={MINIMAL.tinta} /></Pressable>
                </View>
                <TextoMinimal size={15} color={MINIMAL.secundario}>×</TextoMinimal>
                <TextInput
                  value={it.precio_unitario_con_iva ? formatoCLP(it.precio_unitario_con_iva) : ''}
                  onChangeText={(v) => cambiar(tipo, idx, { precio_unitario_con_iva: Number(soloDigitos(v).slice(0, 9) || 0) })}
                  onFocus={desplazarAlFoco}
                  keyboardType="number-pad"
                  placeholder="Falta precio"
                  placeholderTextColor="#E58A8A"
                  style={[s.precio, !(it.precio_unitario_con_iva > 0) && s.precioFalta]}
                  accessibilityLabel={'Precio unitario de ' + it.nombre}
                  testID={'edicion-precio-' + it.id}
                />
                {ancho >= 360 ? <TextoMinimal peso="semi" size={15} style={s.subtotal}>{formatoCLP(it.subtotal_con_iva)}</TextoMinimal> : null}
              </View>
              {ancho < 360 ? <TextoMinimal peso="semi" size={15} style={s.subtotalAbajo}>{'Subtotal ' + formatoCLP(it.subtotal_con_iva)}</TextoMinimal> : null}
              {previo && previo.precio_unitario_con_iva !== it.precio_unitario_con_iva ? <TextoMinimal size={13} color={MINIMAL.secundario}>{'Precio anterior: ' + formatoCLP(previo.precio_unitario_con_iva)}</TextoMinimal> : null}
            </View>
          );
        })}
      </View>
    );
  };

  const invalido = listo ? borradorV7.invalido() : null;
  const v = b?.original.vehiculo;

  return (
    <SafeAreaView style={s.pantalla}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <CabeceraV7 titulo={'Cotización N.º\u00a0' + (b?.original.numero ?? '')} onVolver={() => (router.canGoBack() ? router.back() : router.replace('/' as never))} derecha={listo && borradorV7.sucio() ? <View style={s.pastilla}><TextoMinimal size={13} color="#E2B93B">● Sin guardar</TextoMinimal></View> : null} testID="edicion-volver" />
        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          <TextoMinimal peso="semi" size={32}>Editar cotización</TextoMinimal>
          {cargando ? <TextoMinimal size={15} color={MINIMAL.secundario}>Cargando…</TextoMinimal> : null}
          {error ? <TextoMinimal size={14} color="#E58A8A">{error}</TextoMinimal> : null}
          {listo && b ? (
            <>
              <View style={s.fila}>
                {v?.patente ? <View style={s.patente}><TextoMinimal peso="semi" size={13}>{patenteVisible(v.patente)}</TextoMinimal></View> : null}
                <TextoMinimal size={15} color={MINIMAL.secundario}>{[v?.marca, v?.modelo, v?.anio].filter(Boolean).join(' ')}</TextoMinimal>
              </View>
              {!b.original.editable ? <TextoMinimal size={14} color="#E2B93B">Esta cotización ya no está en borrador; solo puedes revisarla.</TextoMinimal> : null}
              {grupo('mano_obra', 'Mano de obra')}
              {grupo('repuesto', 'Repuestos')}
              {b.quitado ? (
                <View style={[s.fila, s.quitado]}>
                  <TextoMinimal size={14} color={MINIMAL.secundario} style={s.flex}>{'Quitaste ' + b.quitado.item.nombre + ' · ' + formatoCLP(b.quitado.item.subtotal_con_iva)}</TextoMinimal>
                  <Pressable onPress={deshacer} style={s.deshacer} accessibilityRole="button" testID="edicion-deshacer"><TextoMinimal peso="semi" size={15}>Deshacer</TextoMinimal></Pressable>
                </View>
              ) : null}
              <Pressable onPress={() => setAgregar(true)} style={[s.tarjeta, s.fila]} accessibilityRole="button" testID="edicion-agregar">
                <Plus size={18} color={MINIMAL.tinta} />
                <TextoMinimal peso="semi" size={16}>Agregar ítem</TextoMinimal>
              </Pressable>
              <View style={[s.tarjeta, s.fila]}>
                <View style={s.flex}>
                  <TextoMinimal peso="semi" size={16}>Subtotal</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.secundario}>IVA incluido</TextoMinimal>
                </View>
                <TextoMinimal peso="semi" size={24} testID="edicion-subtotal">{b.calculo ? formatoCLP(b.calculo.subtotal_con_iva) : '—'}</TextoMinimal>
              </View>
              {invalido ? <TextoMinimal size={14} color="#E58A8A">{invalido}</TextoMinimal> : null}
            </>
          ) : null}
        </ScrollView>
        {listo && b ? (
          <View style={s.pie}>
            <BotonEnCurso titulo="Continuar a descuento y total" deshabilitado={!b.original.editable || !!invalido} onPress={() => router.push((`/descuento-total?id=${b.id}`) as never)} testID="edicion-continuar" />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <HojaArrastrable visible={agregar} onCerrar={() => setAgregar(false)} testID="edicion-hoja-agregar">
        <TextoMinimal peso="semi" size={24}>Agregar ítem</TextoMinimal>
        <TextoMinimal size={15} color={MINIMAL.secundario}>Escribe el ítem y su precio con IVA. Si falta un precio, no se agrega.</TextoMinimal>
        <View style={s.segmento}>
          {(['mano_obra', 'repuesto'] as Tipo[]).map((t) => (
            <Pressable key={t} onPress={() => setNuevo({ ...nuevo, tipo: t })} style={[s.seg, nuevo.tipo === t && s.segActivo]} accessibilityRole="button" accessibilityState={{ selected: nuevo.tipo === t }}>
              <TextoMinimal peso="semi" size={15} color={nuevo.tipo === t ? MINIMAL.fondo : MINIMAL.secundario}>{t === 'mano_obra' ? 'Mano de obra' : 'Repuesto'}</TextoMinimal>
            </Pressable>
          ))}
        </View>
        <TextInput value={nuevo.nombre} onChangeText={(t) => setNuevo({ ...nuevo, nombre: t })} placeholder="Nombre del ítem" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Nombre del ítem" testID="agregar-nombre" />
        <View style={s.fila}>
          <View style={s.flex}>
            <TextoMinimal size={13} color={MINIMAL.secundario}>Cantidad</TextoMinimal>
            <TextInput value={nuevo.cantidad} onChangeText={(t) => setNuevo({ ...nuevo, cantidad: soloDigitos(t).slice(0, 3) })} keyboardType="number-pad" style={s.input} accessibilityLabel="Cantidad" testID="agregar-cantidad" />
          </View>
          <View style={s.flex}>
            <TextoMinimal size={13} color={MINIMAL.secundario}>Precio unitario</TextoMinimal>
            <TextInput value={nuevo.precio ? formatoCLP(Number(nuevo.precio)) : ''} onChangeText={(t) => setNuevo({ ...nuevo, precio: soloDigitos(t).slice(0, 9) })} keyboardType="number-pad" placeholder="$0" placeholderTextColor="#8E8E95" style={s.input} accessibilityLabel="Precio unitario con IVA" testID="agregar-precio" />
          </View>
        </View>
        {nuevoRepetido ? <TextoMinimal size={14} color="#E58A8A">Ese ítem ya está en la cotización.</TextoMinimal> : null}
        <View style={s.fila}>
          <TextoMinimal size={15} style={s.flex}>Total a agregar · IVA incluido</TextoMinimal>
          <TextoMinimal peso="semi" size={20}>{formatoCLP(Number(nuevo.cantidad || 0) * Number(nuevo.precio || 0))}</TextoMinimal>
        </View>
        <BotonEnCurso titulo="Agregar ítem" deshabilitado={!nuevoValido} onPress={agregarItem} testID="agregar-confirmar" />
      </HojaArrastrable>

      <HojaSinGuardar salida={salida} setSalida={setSalida} permitir={permitir} b={b} guardando={false} onGuardar={async () => {
        if (!b) return false;
        try {
          const e = await edicionV7.guardar(b.id, borradorV7.cuerpo());
          borradorV7.limpiar();
          borradorV7.iniciar(e);
          return true;
        } catch (err) {
          setError(mensajeErrorApi(err, 'No pudimos guardar los cambios.'));
          return false;
        }
      }} />
    </SafeAreaView>
  );
}

export const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  flex: { flex: 1 },
  contenido: { padding: 20, gap: 14, paddingBottom: 32 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tarjeta: { backgroundColor: '#1A1A1D', borderRadius: 18, padding: 16, gap: 8 },
  item: { gap: 8, paddingVertical: 8 },
  borde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2E2E33' },
  iconoChico: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cantidad: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#3A3A40', borderRadius: 12 },
  paso: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  precio: { width: 92, flexShrink: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 10, color: MINIMAL.tinta, fontSize: 16, textAlign: 'right', outlineStyle: 'none' as never },
  precioFalta: { borderColor: '#E58A8A' },
  subtotal: { flex: 1, textAlign: 'right' },
  subtotalAbajo: { textAlign: 'right' },
  quitado: { paddingHorizontal: 4 },
  deshacer: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  patente: { borderWidth: 1, borderColor: '#3A3A40', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  pastilla: { borderRadius: 14, backgroundColor: '#2A2416', paddingHorizontal: 10, paddingVertical: 6 },
  pie: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 8 },
  comparar: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1F1F23', borderRadius: 16, padding: 14 },
  descartar: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  segmento: { flexDirection: 'row', backgroundColor: '#1F1F23', borderRadius: 24, padding: 4 },
  seg: { flex: 1, minHeight: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  segActivo: { backgroundColor: MINIMAL.tinta },
  input: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#3A3A40', paddingHorizontal: 14, color: MINIMAL.tinta, fontSize: 16, outlineStyle: 'none' as never },
});
