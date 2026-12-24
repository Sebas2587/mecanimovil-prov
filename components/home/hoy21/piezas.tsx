import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, ChevronRight, Ellipsis, MessageCircle, Sparkles } from 'lucide-react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { COLOR_ESTADO, HOY, RADIO, TARJETA, texto } from './estilos';
import { FILTROS_HOY, type AccionItem, type FiltroHoy, type ItemHoy } from './modelo';

type Actuar = (item: ItemHoy, accion: AccionItem) => void;
export type TonoBoton = 'marca' | 'tinta' | 'suave' | 'texto';

export function tonoPrincipal(item: ItemHoy, esPrimero: boolean): TonoBoton {
  if (item.estado === 'rechazada') return 'texto';
  if (esPrimero) return 'marca';
  return item.estado === 'vista' || item.estado === 'enviada' ? 'suave' : 'tinta';
}

function Boton({ etiqueta, tono, onPress, compacto, descripcion }: {
  etiqueta: string;
  tono: TonoBoton;
  onPress: () => void;
  compacto?: boolean;
  descripcion: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={descripcion}
      style={({ pressed }) => [
        s.boton,
        compacto ? s.botonCompacto : s.botonLleno,
        tono === 'marca' && { backgroundColor: HOY.marca },
        tono === 'tinta' && { backgroundColor: HOY.tinta },
        tono === 'suave' && { backgroundColor: HOY.suave },
        pressed && s.presionado,
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          texto.fuerte,
          tono === 'marca' || tono === 'tinta' ? { color: HOY.papel } : tono === 'texto' ? { color: HOY.gris } : null,
        ]}
      >
        {etiqueta}
      </Text>
    </Pressable>
  );
}

function BotonMas({ item, onPress, compacto }: { item: ItemHoy; onPress: () => void; compacto?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Más acciones: ${item.titulo}`}
      style={({ pressed }) => [s.mas, compacto && s.masCompacto, pressed && s.presionado]}
    >
      <Ellipsis size={20} color={HOY.tinta} />
    </Pressable>
  );
}

function Estado({ item }: { item: ItemHoy }) {
  const color = COLOR_ESTADO[item.estado];
  return (
    <View style={s.estado}>
      <View style={[s.punto, { backgroundColor: color }]} />
      <Text numberOfLines={1} style={[texto.fuerte, s.estadoTexto, { color }]}>{item.badge}</Text>
    </View>
  );
}

function Contenido({ item, tono, onActuar, onMas }: {
  item: ItemHoy;
  tono: TonoBoton;
  onActuar: Actuar;
  onMas: (item: ItemHoy) => void;
}) {
  return (
    <>
      <View style={s.entre}>
        <Estado item={item} />
        <Text style={texto.menor}>{item.hace}</Text>
      </View>
      <View style={s.entre}>
        <Text numberOfLines={2} style={[texto.titulo, s.crece]}>{item.titulo}</Text>
        {item.monto ? <Text style={[texto.titulo, texto.cifra]}>{item.monto}</Text> : null}
      </View>
      <Text numberOfLines={1} style={texto.menor}>
        {[item.vehiculo, item.cliente].filter(Boolean).join(' · ') || item.micro}
      </Text>
      <View style={s.acciones}>
        <Boton
          etiqueta={item.principal.etiqueta}
          descripcion={`${item.principal.etiqueta}: ${item.titulo}`}
          tono={tono}
          onPress={() => onActuar(item, item.principal)}
        />
        <BotonMas item={item} onPress={() => onMas(item)} />
      </View>
    </>
  );
}

/** Tarjeta móvil. Si hay recordatorio, deslizar a la izquierda muestra el acceso rápido. */
export function HoyTarjeta({ item, tono, onActuar, onMas }: {
  item: ItemHoy;
  tono: TonoBoton;
  onActuar: Actuar;
  onMas: (item: ItemHoy) => void;
}) {
  const [ancho, setAncho] = useState(0);
  const recordar = [item.principal, ...item.secundarias].find((a) => a.tipo === 'recordar');
  const cuerpo = <Contenido item={item} tono={tono} onActuar={onActuar} onMas={onMas} />;
  if (!recordar) return <View style={[s.tarjeta, TARJETA]}>{cuerpo}</View>;
  return (
    <View style={[s.deslizable, TARJETA]} onLayout={(e) => setAncho(e.nativeEvent.layout.width - 2)}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToOffsets={[0, 176]}
        decelerationRate="fast"
      >
        <View style={[s.tarjeta, ancho ? { width: ancho } : null]}>{cuerpo}</View>
        {ancho ? (
          <>
            <Pressable style={[s.rapida, { backgroundColor: HOY.tinta }]} onPress={() => onActuar(item, recordar)} accessibilityRole="button" accessibilityLabel={`Recordar: ${item.titulo}`}>
              <Bell size={20} color={HOY.papel} />
              <Text style={[texto.fuerte, { color: HOY.papel }]}>Recordar</Text>
            </Pressable>
            <Pressable style={[s.rapida, { backgroundColor: HOY.gris }]} onPress={() => onMas(item)} accessibilityRole="button" accessibilityLabel={`Más opciones: ${item.titulo}`}>
              <Ellipsis size={20} color={HOY.papel} />
              <Text style={[texto.fuerte, { color: HOY.papel }]}>Más</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** Fila de escritorio: una acción y el menú. */
export function HoyFila({ item, tono, onActuar, onMas }: {
  item: ItemHoy;
  tono: TonoBoton;
  onActuar: Actuar;
  onMas: (item: ItemHoy) => void;
}) {
  return (
    <View style={s.fila}>
      <View style={s.colEstado}>
        <Estado item={item} />
        <Text style={texto.menor}>{item.hace}</Text>
      </View>
      <View style={s.colServicio}>
        <Text numberOfLines={2} style={texto.fuerte}>{item.titulo}</Text>
        <Text numberOfLines={2} style={texto.menor}>{[item.vehiculo, item.cliente].filter(Boolean).join(' · ')}</Text>
      </View>
      <View style={s.colMonto}>
        <Text style={[texto.fuerte, texto.cifra]}>{item.monto || '—'}</Text>
        <Text numberOfLines={2} style={texto.menor}>{item.micro}</Text>
      </View>
      <View style={s.colAccion}>
        <Boton compacto etiqueta={item.principal.etiqueta} descripcion={`${item.principal.etiqueta}: ${item.titulo}`} tono={tono} onPress={() => onActuar(item, item.principal)} />
        <BotonMas compacto item={item} onPress={() => onMas(item)} />
      </View>
    </View>
  );
}

export function HoyHoja({ item, onClose, onActuar }: {
  item: ItemHoy | null;
  onClose: () => void;
  onActuar: Actuar;
}) {
  if (!item) return null;
  const actuar = (accion: AccionItem) => {
    onClose();
    onActuar(item, accion);
  };
  return (
    <BottomSheet visible onClose={onClose} style={s.hoja}>
      <ScrollView>
        <View style={s.entre}>
          <Estado item={item} />
          <Text style={texto.menor}>{item.hace}</Text>
        </View>
        <Text style={[texto.titulo, s.hojaTitulo]}>{item.titulo}</Text>
        <Text style={texto.menor}>{[item.vehiculo, item.cliente, item.monto].filter(Boolean).join(' · ')}</Text>
        <View style={s.quePaso}>
          <Text style={texto.cuerpo}>
            <Text style={texto.fuerte}>Qué pasó: </Text>
            {item.quePaso}
          </Text>
        </View>
        {item.secundarias.map((accion) => (
          <Pressable key={accion.etiqueta} style={s.opcion} onPress={() => actuar(accion)} accessibilityRole="button" accessibilityLabel={accion.etiqueta}>
            <View style={s.crece}>
              <Text style={texto.fuerte}>{accion.etiqueta}</Text>
              <Text style={texto.menor}>{accion.detalle}</Text>
            </View>
            <ChevronRight size={18} color={HOY.gris} />
          </Pressable>
        ))}
        <View style={s.hojaPie}>
          <Boton etiqueta={item.principal.etiqueta} descripcion={item.principal.etiqueta} tono={item.estado === 'rechazada' ? 'tinta' : 'marca'} onPress={() => actuar(item.principal)} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

export type Kpi = { id: string; label: string; valor: number | null; onPress: () => void };

export function HoyKpis({ kpis }: { kpis: Kpi[] }) {
  return (
    <View style={s.kpis}>
      {kpis.map((kpi) => (
        <Pressable
          key={kpi.id}
          onPress={kpi.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${kpi.label}: ${kpi.valor ?? 'sin dato'}`}
          style={({ pressed }) => [s.kpi, TARJETA, pressed && s.presionado]}
        >
          <View style={s.entre}>
            <Text style={[s.kpiValor, texto.cifra]}>{kpi.valor ?? '—'}</Text>
            <ChevronRight size={16} color={HOY.gris} />
          </View>
          <Text numberOfLines={2} style={[texto.menor, s.kpiLabel]}>{kpi.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function HoyFiltros({ activo, conteos, onChange }: {
  activo: FiltroHoy;
  conteos: Record<FiltroHoy, number>;
  onChange: (filtro: FiltroHoy) => void;
}) {
  return (
    <View style={s.riel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rielContenido}>
        {FILTROS_HOY.map((filtro) => {
          const on = filtro.id === activo;
          return (
            <Pressable
              key={filtro.id}
              onPress={() => onChange(filtro.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[s.segmento, on && s.segmentoOn]}
            >
              <Text style={[on ? texto.fuerte : texto.cuerpo, !on && { color: HOY.gris }]}>
                {filtro.label} <Text style={[texto.cifra, s.conteo]}>{conteos[filtro.id]}</Text>
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function HoyFilaAviso({ icono, titulo, detalle, onPress }: {
  icono: 'agente' | 'mensajes';
  titulo: string;
  detalle: string;
  onPress: () => void;
}) {
  const Icono = icono === 'agente' ? Sparkles : MessageCircle;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${titulo} ${detalle}`} style={({ pressed }) => [s.aviso, TARJETA, pressed && s.presionado]}>
      <Icono size={18} color={icono === 'agente' ? HOY.marca : HOY.tinta} />
      <Text numberOfLines={2} style={[texto.cuerpo, s.crece]}>
        {titulo} <Text style={texto.fuerte}>{detalle}</Text>
      </Text>
      <ChevronRight size={18} color={HOY.gris} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  crece: { flex: 1, minWidth: 0 },
  entre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  estadoTexto: { flexShrink: 1 },
  punto: { width: 7, height: 7, borderRadius: 4 },
  tarjeta: { padding: 14, gap: 4 },
  deslizable: { overflow: 'hidden' },
  rapida: { width: 88, alignItems: 'center', justifyContent: 'center', gap: 6 },
  acciones: { flexDirection: 'row', gap: 8, marginTop: 8 },
  boton: { alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 14 },
  botonLleno: { flex: 1, minHeight: 44 },
  botonCompacto: { minHeight: 36 },
  presionado: { opacity: 0.8 },
  mas: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: HOY.suave },
  masCompacto: { width: 36, height: 36 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: 1, borderTopColor: HOY.linea },
  colEstado: { width: 164 },
  colServicio: { flex: 1.3, minWidth: 0 },
  colMonto: { flex: 1, minWidth: 0 },
  colAccion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, width: 220 },
  hoja: { backgroundColor: HOY.papel, paddingHorizontal: 16, maxHeight: '85%' },
  hojaTitulo: { marginTop: 8 },
  quePaso: { backgroundColor: HOY.lienzo, borderRadius: 10, padding: 12, marginTop: 12, marginBottom: 4 },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: 1, borderBottomColor: HOY.linea },
  hojaPie: { flexDirection: 'row', marginTop: 16 },
  kpis: { flexDirection: 'row', gap: 8 },
  kpi: { flex: 1, minWidth: 0, minHeight: 64, paddingHorizontal: 10, paddingVertical: 10 },
  kpiLabel: { fontSize: 12, lineHeight: 16 },
  kpiValor: { ...texto.titulo, fontSize: 22, lineHeight: 28 },
  riel: { backgroundColor: HOY.riel, borderRadius: RADIO, overflow: 'hidden' },
  rielContenido: { padding: 4, gap: 2 },
  segmento: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  segmentoOn: { backgroundColor: HOY.papel },
  conteo: { fontSize: 12 },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14, paddingVertical: 8 },
});
