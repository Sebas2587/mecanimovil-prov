import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, Car, CheckCircle2, ChevronDown, ChevronUp, Cpu, ExternalLink, FileText, ShieldCheck, Sparkles, User, Wrench } from 'lucide-react-native';
import { AGENTE } from '@/design-system/tokens/agente';
import { COLORS } from '@/app/design-system/tokens';
import { TYPOGRAPHY } from '@/app/design-system/tokens/typography';
import type { BloqueOrquestacion, BloqueUi, ComprobanteAccion } from '@/utils/agenteTaller/tipos';

const FF = TYPOGRAPHY.fontFamily;
const I = COLORS.institutional;

type Props = {
  bloques?: BloqueUi[];
  comprobante?: ComprobanteAccion;
  orquestacion?: BloqueOrquestacion;
  oscuro?: boolean;
};

type Tema = {
  card: string;
  cardInner: string;
  borde: string;
  tinta: string;
  tenue: string;
  marca: string;
  marcaSuave: string;
  verde: string;
  verdeBg: string;
  verdeBorde: string;
  aviso: string;
  avisoBg: string;
};

function temaPara(oscuro: boolean): Tema {
  if (oscuro) {
    return {
      card: AGENTE.elevado,
      cardInner: AGENTE.elevadoAlto,
      borde: AGENTE.borde,
      tinta: AGENTE.tinta,
      tenue: AGENTE.tenue,
      marca: AGENTE.marca,
      marcaSuave: AGENTE.marcaSuave,
      verde: '#34D399',
      verdeBg: 'rgba(16, 185, 129, 0.14)',
      verdeBorde: 'rgba(52, 211, 153, 0.35)',
      aviso: '#FBBF24',
      avisoBg: 'rgba(251, 191, 36, 0.14)',
    };
  }
  return {
    card: '#FFFFFF',
    cardInner: '#F4F4F6',
    borde: I.surfaceStrong,
    tinta: I.ink,
    tenue: I.muted,
    marca: I.primary,
    marcaSuave: 'rgba(253, 43, 123, 0.10)',
    verde: '#047857',
    verdeBg: '#ECFDF5',
    verdeBorde: '#A7F3D0',
    aviso: '#B45309',
    avisoBg: '#FFFBEB',
  };
}

function formatearHora(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('es-CL', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

const ComprobanteCard = React.memo(function ComprobanteCard({
  comp,
  t,
}: {
  comp: ComprobanteAccion;
  t: Tema;
}) {
  const fecha = formatearHora(comp.creado_en);
  return (
    <View
      style={[
        s.comprobante,
        { backgroundColor: t.verdeBg, borderColor: t.verdeBorde },
      ]}
      accessibilityLabel="Comprobante de acción verificada en base de datos"
    >
      <View style={s.filaTop}>
        <View style={s.badgeVerdeRow}>
          <ShieldCheck size={15} color={t.verde} />
          <Text style={[s.badgeVerdeTexto, { color: t.verde }]}>
            {comp.verificado_en_bd ? 'Verificado en BD' : 'Ejecutado'}
          </Text>
        </View>
        <Text style={[s.metaChica, { color: t.tenue }]} numberOfLines={1}>
          {comp.entidad}{comp.entidad_id ? ` #${comp.entidad_id}` : ''}
        </Text>
      </View>

      <Text style={[s.cardTitulo, { color: t.tinta }]}>{comp.titulo}</Text>
      {comp.evidencia ? (
        <Text style={[s.evidencia, { color: t.tenue }]}>{comp.evidencia}</Text>
      ) : null}

      {comp.cambios && comp.cambios.length > 0 ? (
        <View style={[s.cambiosBox, { backgroundColor: t.card, borderColor: t.borde }]}>
          {comp.cambios.slice(0, 5).map((c, i) => (
            <View key={`${c.campo}-${i}`} style={s.cambioRow}>
              <Text style={[s.cambioCampo, { color: t.tenue }]}>{c.campo}:</Text>
              <Text style={[s.cambioVal, { color: t.tinta }]}>
                {c.antes ? `${c.antes} → ${c.despues}` : c.despues}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {fecha ? <Text style={[s.fechaPie, { color: t.tenue }]}>{fecha}</Text> : null}
    </View>
  );
});


const AGENTE_LABEL_CORTO: Record<string, string> = {
  captura: 'Captura',
  cotizaciones: 'Cotizaciones',
  envio: 'Envío',
  seguimiento: 'Seguimiento',
  taller: 'Taller',
};

const OrquestacionCard = React.memo(function OrquestacionCard({
  orq,
  t,
}: {
  orq: BloqueOrquestacion;
  t: Tema;
}) {
  const [abierto, setAbierto] = useState(false);
  const agentes = orq.agentes ?? [];
  const nombresCortos = agentes
    .map((a) => AGENTE_LABEL_CORTO[a.id] || a.nombre)
    .filter(Boolean);

  return (
    <View style={[s.orqBox, { backgroundColor: t.card, borderColor: t.borde }]}>
      <Pressable
        onPress={() => setAbierto((v) => !v)}
        style={s.orqHeader}
        accessibilityRole="button"
        accessibilityLabel="Ver traza de agentes especializados"
      >
        <View style={s.orqHeaderLeft}>
          <Cpu size={14} color={t.marca} />
          <Text style={[s.orqTitulo, { color: t.tinta }]} numberOfLines={1}>
            {nombresCortos.length > 0 ? nombresCortos.join(' · ') : 'Orquestación multi-agente'}
          </Text>
          {orq.evaluador?.aprobado ? (
            <View style={[s.estadoPill, { backgroundColor: t.verdeBg }]}>
              <Text style={[s.estadoTexto, { color: t.verde }]}>Evaluado</Text>
            </View>
          ) : null}
        </View>
        {abierto ? <ChevronUp size={16} color={t.tenue} /> : <ChevronDown size={16} color={t.tenue} />}
      </Pressable>

      {abierto ? (
        <View style={[s.orqBody, { borderTopColor: t.borde }]}>
          {agentes.map((a, i) => (
            <View key={`ag-${a.id}-${i}`} style={[s.orqFila, { backgroundColor: t.cardInner, borderColor: t.borde }]}>
              <Text style={[s.orqAgenteNombre, { color: t.tinta }]}>{a.nombre}</Text>
              {a.resumen ? <Text style={[s.itemSub, { color: t.tenue }]}>{a.resumen}</Text> : null}
            </View>
          ))}
          {orq.fases_completadas?.length ? (
            <Text style={[s.metaChica, { color: t.tenue }]}>
              Fases: {orq.fases_completadas.length}/6 completadas · Crítico: {orq.evaluador?.ciclos ?? 1} ciclo(s)
            </Text>
          ) : null}
          {orq.aprendizaje?.guardado ? (
            <View style={[s.badgeVerdeRow, { marginTop: 2 }]}>
              <Sparkles size={13} color={t.marca} />
              <Text style={[s.metaChica, { color: t.marca }]}>
                Aprendido: {orq.aprendizaje.nombre}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

export const BloquesUiAgente = React.memo(function BloquesUiAgente({
  bloques,
  comprobante,
  orquestacion,
  oscuro = true,
}: Props) {
  const t = temaPara(oscuro);
  const lista: BloqueUi[] = [...(bloques ?? [])];
  if (orquestacion && !lista.some((b) => b.tipo === 'orquestacion')) {
    lista.unshift(orquestacion);
  }
  if (
    comprobante &&
    !lista.some((b) => b.tipo === 'comprobante' && b.id && b.id === comprobante.id)
  ) {
    lista.push(comprobante);
  }
  if (!lista.length) return null;

  return (
    <View style={s.stack}>
      {lista.map((bloque, idx) => {
        if (bloque.tipo === 'comprobante') {
          return <ComprobanteCard key={`comp-${bloque.id ?? idx}`} comp={bloque} t={t} />;
        }


        if (bloque.tipo === 'orquestacion') {
          return <OrquestacionCard key={`orq-${idx}`} orq={bloque} t={t} />;
        }

        if (bloque.tipo === 'vehiculo_resuelto') {
          const desc = [bloque.marca, bloque.modelo, bloque.anio].filter(Boolean).join(' ');
          const extra = [bloque.cilindraje, bloque.tipo_motor].filter(Boolean).join(' · ');
          return (
            <View key={`veh-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <Car size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                {bloque.fuente ? (
                  <View style={[s.estadoPill, { backgroundColor: t.verdeBg }]}>
                    <Text style={[s.estadoTexto, { color: t.verde }]}>{bloque.fuente}</Text>
                  </View>
                ) : null}
              </View>
              <View style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}>
                <View style={s.filaTop}>
                  <Text style={[s.itemTitulo, { color: t.tinta }]}>{desc || bloque.patente}</Text>
                  {bloque.patente ? (
                    <View style={[s.chip, { borderColor: t.borde, backgroundColor: t.card }]}>
                      <Text style={[s.chipTexto, { color: t.tinta }]}>{bloque.patente}</Text>
                    </View>
                  ) : null}
                </View>
                {extra ? <Text style={[s.itemSub, { color: t.tenue }]}>{extra}</Text> : null}
                {bloque.vin ? <Text style={[s.metaChica, { color: t.tenue }]}>VIN: {bloque.vin}</Text> : null}
              </View>
            </View>
          );
        }

        if (bloque.tipo === 'cotizacion_desglose') {
          return (
            <View key={`cdes-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <FileText size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                <View style={[s.contadorPill, { backgroundColor: t.marcaSuave }]}>
                  <Text style={[s.contadorTexto, { color: t.marca }]}>{bloque.total_fmt}</Text>
                </View>
              </View>

              {(bloque.cliente || bloque.vehiculo) ? (
                <Text style={[s.itemSub, { color: t.tenue }]}>
                  {[
                    bloque.cliente,
                    bloque.telefono,
                    bloque.vehiculo ? `${bloque.vehiculo}${bloque.patente ? ` (${bloque.patente})` : ''}` : bloque.patente,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}

              <View style={s.cardsLista}>
                <View style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}>
                  <View style={s.filaTop}>
                    <Text style={[s.itemTitulo, { color: t.tinta }]}>Mano de obra (neto)</Text>
                    <Text style={[s.precioPrincipal, { color: t.tinta }]}>{bloque.mano_obra_fmt}</Text>
                  </View>
                </View>

                {(bloque.repuestos ?? []).map((rep, j) => (
                  <View key={`rep-${j}`} style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}>
                    <View style={s.filaTop}>
                      <Text style={[s.itemTitulo, { color: t.tinta }]}>
                        {rep.cantidad > 1 ? `${rep.cantidad}x ` : ''}{rep.nombre}
                      </Text>
                      <Text style={[s.precioPrincipal, { color: t.tinta }]}>{rep.precio_fmt}</Text>
                    </View>
                    <View style={s.precioRow}>
                      {rep.tienda ? <Text style={[s.itemSub, { color: t.tenue }]}>{rep.tienda}</Text> : null}
                      {rep.url ? (
                        <Pressable
                          onPress={() => {
                            void Linking.openURL(rep.url as string);
                          }}
                          style={s.linkBtn}
                          accessibilityRole="link"
                        >
                          <ExternalLink size={12} color={t.marca} />
                          <Text style={[s.metaChica, { color: t.marca }]}>Ver tienda</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>

              <View style={[s.totalesBox, { backgroundColor: t.cardInner, borderColor: t.borde }]}>
                <View style={s.filaTop}>
                  <Text style={[s.itemSub, { color: t.tenue }]}>Subtotal neto</Text>
                  <Text style={[s.itemSub, { color: t.tinta }]}>{bloque.subtotal_neto_fmt}</Text>
                </View>
                <View style={s.filaTop}>
                  <Text style={[s.itemSub, { color: t.tenue }]}>IVA (19%)</Text>
                  <Text style={[s.itemSub, { color: t.tinta }]}>{bloque.iva_fmt}</Text>
                </View>
                <View style={[s.filaTop, { marginTop: 2 }]}>
                  <Text style={[s.itemTitulo, { color: t.tinta }]}>Total CLP</Text>
                  <Text style={[s.precioPrincipal, { color: t.marca }]}>{bloque.total_fmt}</Text>
                </View>
              </View>

              {(bloque.advertencias ?? []).map((adv, j) => (
                <Text key={`adv-${j}`} style={[s.metaChica, { color: t.aviso }]}>
                  • {adv}
                </Text>
              ))}
            </View>
          );
        }

        if (bloque.tipo === 'servicios_agrupados') {
          return (
            <View key={`srv-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <Wrench size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                <View style={[s.contadorPill, { backgroundColor: t.marcaSuave }]}>
                  <Text style={[s.contadorTexto, { color: t.marca }]}>
                    {bloque.activos} activos · {bloque.total} total
                  </Text>
                </View>
              </View>

              {bloque.categorias.map((cat) => (
                <View key={cat.nombre} style={s.catGrupo}>
                  <View style={s.catHeader}>
                    <Text style={[s.catNombre, { color: t.tenue }]}>{cat.nombre.toUpperCase()}</Text>
                    <Text style={[s.catCount, { color: t.tenue }]}>{cat.cantidad}</Text>
                  </View>
                  <View style={s.cardsLista}>
                    {cat.items.map((item, j) => (
                      <View
                        key={`${cat.nombre}-${item.id ?? j}`}
                        style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}
                      >
                        <View style={s.filaTop}>
                          <Text style={[s.itemTitulo, { color: t.tinta }]}>{item.nombre}</Text>
                          <View
                            style={[
                              s.estadoPill,
                              { backgroundColor: item.activo ? t.verdeBg : t.avisoBg },
                            ]}
                          >
                            <Text
                              style={[
                                s.estadoTexto,
                                { color: item.activo ? t.verde : t.aviso },
                              ]}
                            >
                              {item.estado}
                            </Text>
                          </View>
                        </View>
                        {item.marcas_modelos ? (
                          <Text style={[s.itemSub, { color: t.tenue }]}>{item.marcas_modelos}</Text>
                        ) : null}
                        <View style={s.precioRow}>
                          <Text style={[s.precioPrincipal, { color: t.tinta }]}>{item.precio_clp}</Text>
                          {item.mano_obra_clp ? (
                            <Text style={[s.precioDetalle, { color: t.tenue }]}>
                              Mano de obra {item.mano_obra_clp}
                              {item.repuestos_clp ? ` · Rep. ${item.repuestos_clp}` : ''}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          );
        }

        if (bloque.tipo === 'cotizaciones') {
          return (
            <View key={`cot-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <FileText size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                <Text style={[s.metaChica, { color: t.tenue }]}>{bloque.total}</Text>
              </View>
              <View style={s.cardsLista}>
                {bloque.items.map((c, j) => (
                  <View
                    key={`cot-i-${c.id ?? j}`}
                    style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}
                  >
                    <View style={s.filaTop}>
                      <Text style={[s.itemTitulo, { color: t.tinta }]}>
                        {c.folio} · {c.servicio}
                      </Text>
                      <View style={[s.estadoPill, { backgroundColor: t.marcaSuave }]}>
                        <Text style={[s.estadoTexto, { color: t.marca }]}>{c.estado}</Text>
                      </View>
                    </View>
                    <Text style={[s.itemSub, { color: t.tenue }]}>
                      {c.cliente}
                      {c.vehiculo ? ` · ${c.vehiculo}` : ''}
                      {c.patente ? ` (${c.patente})` : ''}
                    </Text>
                    <View style={s.precioRow}>
                      <Text style={[s.precioPrincipal, { color: t.tinta }]}>{c.total_clp}</Text>
                      {c.fecha ? <Text style={[s.precioDetalle, { color: t.tenue }]}>{c.fecha}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          );
        }

        if (bloque.tipo === 'clientes') {
          return (
            <View key={`cli-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <User size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                <Text style={[s.metaChica, { color: t.tenue }]}>{bloque.total}</Text>
              </View>
              <View style={s.cardsLista}>
                {bloque.items.map((cli, j) => (
                  <View
                    key={`cli-i-${cli.id ?? j}`}
                    style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}
                  >
                    <View style={s.filaTop}>
                      <Text style={[s.itemTitulo, { color: t.tinta }]}>{cli.nombre}</Text>
                      {cli.canal ? (
                        <Text style={[s.metaChica, { color: t.marca }]}>{cli.canal}</Text>
                      ) : null}
                    </View>
                    {cli.telefono || cli.correo ? (
                      <Text style={[s.itemSub, { color: t.tenue }]}>
                        {[cli.telefono, cli.correo].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                    {cli.patentes && cli.patentes.length > 0 ? (
                      <View style={s.chipsRow}>
                        {cli.patentes.map((p) => (
                          <View key={p} style={[s.chip, { backgroundColor: t.card, borderColor: t.borde }]}>
                            <Text style={[s.chipTexto, { color: t.tinta }]}>{p}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          );
        }

        if (bloque.tipo === 'resumen_kpis') {
          return (
            <View key={`kpi-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <CheckCircle2 size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
              </View>
              <View style={s.kpiGrid}>
                {bloque.kpis.map((k, j) => (
                  <View
                    key={`${k.etiqueta}-${j}`}
                    style={[s.kpiCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}
                  >
                    <Text style={[s.kpiLabel, { color: t.tenue }]}>{k.etiqueta}</Text>
                    <Text
                      style={[
                        s.kpiValor,
                        {
                          color:
                            k.tono === 'positivo'
                              ? t.verde
                              : k.tono === 'marca'
                                ? t.marca
                                : t.tinta,
                        },
                      ]}
                    >
                      {k.valor}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        }

        if (bloque.tipo === 'agenda') {
          return (
            <View key={`ag-${idx}`} style={[s.seccion, { backgroundColor: t.card, borderColor: t.borde }]}>
              <View style={s.seccionHeader}>
                <View style={s.tituloConIcono}>
                  <Calendar size={15} color={t.marca} />
                  <Text style={[s.seccionTitulo, { color: t.tinta }]}>{bloque.titulo}</Text>
                </View>
                <Text style={[s.metaChica, { color: t.tenue }]}>{bloque.total}</Text>
              </View>
              <View style={s.cardsLista}>
                {bloque.items.map((it, j) => (
                  <View
                    key={`ag-i-${it.id}-${j}`}
                    style={[s.itemCard, { backgroundColor: t.cardInner, borderColor: t.borde }]}
                  >
                    <View style={s.filaTop}>
                      <Text style={[s.itemTitulo, { color: t.tinta }]}>{it.titulo}</Text>
                      {it.meta ? <Text style={[s.precioPrincipal, { color: t.tinta }]}>{it.meta}</Text> : null}
                    </View>
                    {it.detalle ? <Text style={[s.itemSub, { color: t.tenue }]}>{it.detalle}</Text> : null}
                  </View>
                ))}
              </View>
            </View>
          );
        }

        return null;
      })}
    </View>
  );
});

const s = StyleSheet.create({
  stack: { gap: 10, minWidth: 0 },
  seccion: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    minWidth: 0,
  },
  seccionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  tituloConIcono: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  seccionTitulo: { fontFamily: FF.sansSemiBold, fontSize: 14, flexShrink: 1 },
  contadorPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  contadorTexto: { fontFamily: FF.sansSemiBold, fontSize: 11 },
  catGrupo: { gap: 6, minWidth: 0 },
  catHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  catNombre: { fontFamily: FF.sansSemiBold, fontSize: 11, letterSpacing: 0.5 },
  catCount: { fontFamily: FF.sansMedium, fontSize: 11 },
  cardsLista: { gap: 8, minWidth: 0 },
  itemCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 4,
    minWidth: 0,
  },
  filaTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
  },
  itemTitulo: { fontFamily: FF.sansSemiBold, fontSize: 14, flex: 1, minWidth: 0 },
  itemSub: { fontFamily: FF.sansRegular, fontSize: 12, lineHeight: 17, flexShrink: 1 },
  estadoPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  estadoTexto: { fontFamily: FF.sansSemiBold, fontSize: 11 },
  precioRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  precioPrincipal: { fontFamily: FF.sansSemiBold, fontSize: 14 },
  precioDetalle: { fontFamily: FF.sansRegular, fontSize: 12, flexShrink: 1 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  chipTexto: { fontFamily: FF.sansSemiBold, fontSize: 11 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kpiCard: {
    flexGrow: 1,
    minWidth: 118,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  kpiLabel: { fontFamily: FF.sansMedium, fontSize: 11 },
  kpiValor: { fontFamily: FF.sansSemiBold, fontSize: 16 },
  comprobante: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 6,
    minWidth: 0,
  },
  badgeVerdeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badgeVerdeTexto: { fontFamily: FF.sansSemiBold, fontSize: 12 },
  cardTitulo: { fontFamily: FF.sansSemiBold, fontSize: 14 },
  evidencia: { fontFamily: FF.sansRegular, fontSize: 12, lineHeight: 17 },
  cambiosBox: { borderRadius: 10, borderWidth: 1, padding: 8, gap: 4, marginTop: 2 },
  cambioRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cambioCampo: { fontFamily: FF.sansMedium, fontSize: 12 },
  cambioVal: { fontFamily: FF.sansSemiBold, fontSize: 12, flexShrink: 1 },
  metaChica: { fontFamily: FF.sansMedium, fontSize: 11 },
  fechaPie: { fontFamily: FF.sansRegular, fontSize: 11, marginTop: 2 },
  orqBox: { borderRadius: 14, borderWidth: 1, overflow: 'hidden', minWidth: 0 },
  orqHeader: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  orqHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  orqTitulo: { fontFamily: FF.sansSemiBold, fontSize: 12, flexShrink: 1 },
  orqBody: { borderTopWidth: 1, padding: 10, gap: 6 },
  orqFila: { borderRadius: 10, borderWidth: 1, padding: 8, gap: 2 },
  orqAgenteNombre: { fontFamily: FF.sansSemiBold, fontSize: 12 },
  totalesBox: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 4 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 },
});
