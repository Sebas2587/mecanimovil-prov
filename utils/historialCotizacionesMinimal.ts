import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import { estadoCotizacionVista } from '@/utils/cotizacionPresentacion';
import { coincideBusquedaCotizacion } from '@/utils/busquedaCotizacion';
import { esCotizacionDePrueba } from '@/utils/filtroCotizacionPrueba';
import { esperaRevisionTaller } from '@/utils/decisionCotizador';
import { estadoSeguimiento } from '@/utils/seguimientoCotizacion';
import type { TonoEstadoMinimal } from '@/components/minimal/tokens';

export type FiltroHistorial = 'todas' | 'aprobadas' | 'sin_respuesta';

export const FILTROS_HISTORIAL: { value: FiltroHistorial; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'aprobadas', label: 'Aprobadas' },
  { value: 'sin_respuesta', label: 'Sin respuesta' },
];

export type ItemHistorial = {
  cotizacion: CotizacionCanal;
  estado: string;
  tono: TonoEstadoMinimal;
  fechaIso: string | null;
  fecha: string;
  cliente: string;
};

export type GrupoHistorial = {
  clave: string;
  titulo: string;
  items: ItemHistorial[];
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** Fecha real de la cotización: envío, o creación si aún no se envió. Vacío si no hay dato. */
export function fechaHistorialIso(c: CotizacionCanal): string | null {
  return c.enviada_en || c.creado_en || null;
}

export function fechaHistorialLegible(iso: string | null | undefined): string {
  if (!iso) return '';
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const d = soloDia
    ? new Date(Number(soloDia[1]), Number(soloDia[2]) - 1, Number(soloDia[3]), 12)
    : new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
}

function limpiar(valor: unknown): string {
  return String(valor ?? '').trim().replace(/\s+/g, ' ');
}

function capitalizar(texto: string): string {
  return texto
    .toLocaleLowerCase('es-CL')
    .replace(/(^|[\s-])(\p{L})/gu, (_m, sep: string, letra: string) => sep + letra.toLocaleUpperCase('es-CL'));
}

export function tituloGrupoVehiculo(c: CotizacionCanal): string {
  const nombre = [limpiar(c.vehiculo_marca), limpiar(c.vehiculo_modelo)].filter(Boolean).join(' ');
  return nombre ? capitalizar(nombre) : 'Sin marca ni modelo';
}

function pasaFiltro(c: CotizacionCanal, filtro: FiltroHistorial): boolean {
  const vista = estadoCotizacionVista(c);
  if (filtro === 'aprobadas') return vista === 'aceptada' || vista === 'agendada' || vista === 'entregada';
  if (filtro === 'sin_respuesta') return vista === 'enviada';
  return true;
}

function tiempo(iso: string | null): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/** Agrupa por marca y modelo; dentro de cada grupo, la más reciente primero. */
export function agruparHistorialCotizaciones(
  cotizaciones: CotizacionCanal[],
  opciones: { filtro?: FiltroHistorial; busqueda?: string; ocultarPruebas?: boolean } = {},
): GrupoHistorial[] {
  const filtro = opciones.filtro ?? 'todas';
  const busqueda = opciones.busqueda ?? '';
  const grupos = new Map<string, GrupoHistorial>();

  for (const c of cotizaciones) {
    if (opciones.ocultarPruebas !== false && esCotizacionDePrueba(c)) continue;
    if (!pasaFiltro(c, filtro)) continue;
    if (busqueda.trim() && !coincideBusquedaCotizacion(c, busqueda)) continue;
    const titulo = tituloGrupoVehiculo(c);
    const clave = titulo.toLocaleLowerCase('es-CL');
    const fechaIso = fechaHistorialIso(c);
    const estado = estadoSeguimiento(c, esperaRevisionTaller(c));
    const item: ItemHistorial = {
      cotizacion: c,
      estado: estado.etiqueta,
      tono: estado.tono,
      fechaIso,
      fecha: fechaHistorialLegible(fechaIso),
      cliente: limpiar(c.cliente_nombre) || limpiar(c.cliente_display),
    };
    const grupo = grupos.get(clave);
    if (grupo) grupo.items.push(item);
    else grupos.set(clave, { clave, titulo, items: [item] });
  }

  const lista = Array.from(grupos.values());
  for (const g of lista) {
    g.items.sort((a, b) => tiempo(b.fechaIso) - tiempo(a.fechaIso) || b.cotizacion.id - a.cotizacion.id);
  }
  lista.sort((a, b) => {
    if (a.titulo === 'Sin marca ni modelo') return 1;
    if (b.titulo === 'Sin marca ni modelo') return -1;
    return tiempo(b.items[0]?.fechaIso ?? null) - tiempo(a.items[0]?.fechaIso ?? null)
      || a.titulo.localeCompare(b.titulo, 'es-CL');
  });
  return lista;
}

export function contarHistorial(grupos: GrupoHistorial[]): number {
  return grupos.reduce((acc, g) => acc + g.items.length, 0);
}
