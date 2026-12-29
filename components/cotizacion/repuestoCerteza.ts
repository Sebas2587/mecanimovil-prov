import type {
  AlternativaRepuesto,
  CertezaPrecio,
  FuenteRepuesto,
  OpcionRepuesto,
  RepuestoCotizacion,
} from '@/services/cotizacionCanalService';
import { tiendaPrecioLinea, urlPrecioLinea } from '@/utils/referenciaTienda';
import { cobraAlCliente } from '@/utils/decisionCotizador';

export const FAMILIAS_SENSIBLES_UI: Record<string, { label: string; opciones: string[] }> = {
  bujia: { label: 'Tipo de bujía', opciones: ['Cobre', 'Platino', 'Iridio'] },
  pastilla_freno: { label: 'Tipo de pastilla', opciones: ['Orgánica', 'Semi-metálica', 'Cerámica'] },
  aceite_motor: { label: 'Tipo de aceite', opciones: ['Mineral', 'Semi-sintético', 'Sintético'] },
  amortiguador: { label: 'Tipo', opciones: ['Hidráulico', 'Gas'] },
  bateria: { label: 'Tecnología', opciones: ['Convencional', 'EFB', 'AGM'] },
  disco_freno: { label: 'Tipo', opciones: ['Liso', 'Ventilado', 'Perforado'] },
};

export function certezaDe(rep: RepuestoCotizacion): CertezaPrecio {
  const raw = String(rep.certeza || '').trim();
  const tienePrecio = (rep.precio_unitario_clp || 0) > 0;
  // El backend deja certeza=sin_precio al crear; la búsqueda web llena el
  // monto después y a veces no reescribe el stamp. No honrar el stamp viejo.
  if (raw === 'sin_precio' && tienePrecio) {
    const fuente = (rep.fuente_marketplace || '').trim().toLowerCase();
    if (fuente === 'catalogo' || fuente === 'catálogo' || fuente === 'proveedor') return 'confirmado';
    if (fuente === 'historial' || fuente === 'web' || fuente === 'mercadolibre') return 'referencial';
    return 'referencial';
  }
  if (raw === 'confirmado' || raw === 'asumido' || raw === 'referencial' || raw === 'sin_precio') {
    return raw;
  }
  const fuente = (rep.fuente_marketplace || '').trim().toLowerCase();
  if (fuente === 'catalogo' || fuente === 'catálogo' || fuente === 'proveedor') return 'confirmado';
  if (fuente === 'historial' || fuente === 'web' || fuente === 'mercadolibre') return 'referencial';
  if (tienePrecio) return 'referencial';
  return 'sin_precio';
}

export function lineaPendientePrecio(rep: RepuestoCotizacion): boolean {
  if (!cobraAlCliente(rep)) return false;
  const c = certezaDe(rep);
  return c !== 'confirmado' && c !== 'asumido';
}

/**
 * Fuente única de verdad para repuestos cobrables que aún requieren fijar precio.
 * Excluye sugerencias pendientes/descartadas y piezas sin clasificar o dudas.
 */
export function pendientesPrecioCotizacion(
  cotizacion?: { repuestos?: RepuestoCotizacion[] | null } | null,
): RepuestoCotizacion[] {
  return (cotizacion?.repuestos ?? []).filter(lineaPendientePrecio);
}

export function familiaDe(rep: RepuestoCotizacion): string {
  const n = (rep.nombre || '').toLowerCase();
  const stored = rep.familia_sensible || '';
  if (stored && _familiaCalzaNombre(stored, n)) return stored;
  if (n.includes('buj') && !_tieneAlguno(n, ['cable', 'bobina'])) return 'bujia';
  if (n.includes('pastilla') || n.includes('balata')) return 'pastilla_freno';
  if (
    (n.includes('aceite') || n.includes('lubricante'))
    && !_tieneAlguno(n, [
      'filtro', 'bomba', 'caja', 'transmision', 'transmisión', 'rodamiento',
      'volante', 'piola', 'embrague', 'clutch', 'reten', 'retén',
    ])
  ) {
    return 'aceite_motor';
  }
  if (n.includes('amortiguador') && !_tieneAlguno(n, ['soporte', 'buje'])) return 'amortiguador';
  if (n.includes('bater') && !_tieneAlguno(n, ['cable', 'borne'])) return 'bateria';
  if (n.includes('disco') && n.includes('freno')) return 'disco_freno';
  return '';
}

function _tieneAlguno(nombre: string, claves: string[]): boolean {
  return claves.some((clave) => nombre.includes(clave));
}

const _FAMILIA_EN_NOMBRE: Record<string, { incluye: string[]; excluye: string[] }> = {
  bujia: { incluye: ['buj'], excluye: ['cable', 'bobina'] },
  pastilla_freno: { incluye: ['pastilla', 'balata'], excluye: [] },
  aceite_motor: {
    incluye: ['aceite', 'lubricante'],
    excluye: [
      'filtro', 'bomba', 'caja', 'transmision', 'transmisión', 'rodamiento',
      'volante', 'piola', 'embrague', 'clutch', 'reten', 'retén',
    ],
  },
  amortiguador: { incluye: ['amortiguador'], excluye: ['soporte', 'buje'] },
  bateria: { incluye: ['bater'], excluye: ['cable', 'borne'] },
  disco_freno: { incluye: ['disco'], excluye: [] },
};

function _familiaCalzaNombre(familia: string, nombre: string): boolean {
  const meta = _FAMILIA_EN_NOMBRE[familia];
  if (!meta) return false;
  if (meta.excluye.some((clave) => nombre.includes(clave))) return false;
  if (familia === 'disco_freno' && !nombre.includes('freno')) return false;
  return meta.incluye.some((clave) => nombre.includes(clave));
}

export function opcionesFamilia(rep: RepuestoCotizacion): string[] {
  return FAMILIAS_SENSIBLES_UI[familiaDe(rep)]?.opciones ?? [];
}

export function labelFamilia(rep: RepuestoCotizacion): string {
  return FAMILIAS_SENSIBLES_UI[familiaDe(rep)]?.label || 'Especificación';
}

/** Precio publicado en la ficha vs techo sugerido (ficha × factor). */
export function montosFichaYTecho(rep?: {
  precio_marketplace_clp?: number;
  precio_min_clp?: number;
  precio_max_clp?: number;
  precio_unitario_clp?: number;
} | null): { ficha: number; techo: number } {
  if (!rep) return { ficha: 0, techo: 0 };
  const unit = Math.round(Number(rep.precio_unitario_clp) || 0);
  const ficha = Math.round(
    Number(rep.precio_marketplace_clp) || Number(rep.precio_min_clp) || unit || 0,
  );
  const techo = Math.round(Number(rep.precio_max_clp) || unit || 0);
  return { ficha, techo };
}

export function formatRangoClp(min?: number, max?: number): string | null {
  const a = Math.round(Number(min) || 0);
  const b = Math.round(Number(max) || 0);
  if (a <= 0 && b <= 0) return null;
  if (a > 0 && b > 0 && a !== b) {
    return `$${a.toLocaleString('es-CL')} – $${b.toLocaleString('es-CL')}`;
  }
  const v = b || a;
  return `$${v.toLocaleString('es-CL')}`;
}

const ETIQUETA_FUENTE: Record<string, string> = {
  proveedor: 'Mis precios',
  catalogo: 'Catálogo del taller',
  historial: 'Historial del taller',
  web: 'Tienda web',
  mercadolibre: 'Mercado Libre',
};

/** Fuentes trazables de la línea; cae al proveedor suelto si el backend es viejo. */
export function fuentesDe(rep: RepuestoCotizacion): FuenteRepuesto[] {
  const detalle = (rep.fuentes_detalle || []).filter((f) => f && (f.tienda || f.dominio || f.url));
  if (detalle.length) return detalle;
  const tienda = (rep.proveedor_nombre || rep.tienda_ml || '').trim();
  const fuente = (rep.fuente_marketplace || rep.fuente_repuesto || '').trim();
  if (!tienda && !fuente) return [];
  return [{
    fuente,
    tienda: tienda || ETIQUETA_FUENTE[fuente] || 'Referencia',
    precio_clp: rep.precio_marketplace_clp || rep.precio_unitario_clp,
    url: rep.url_producto || '',
  }];
}

/**
 * Nombre humano de la tienda. `dominio` es slug crudo (todoautochile.cl,
 * Comercialramirezspa) y no se concatena al nombre que manda el backend.
 */
export function nombreFuente(f: FuenteRepuesto): string {
  const tienda = (f.tienda || '').trim();
  if (tienda) return tienda;
  const dominio = (f.dominio || '').trim();
  return dominio || ETIQUETA_FUENTE[f.fuente || ''] || 'Referencia';
}

/** Nombre de la tienda del precio para chip; nunca casa_sugerida. */
export function casaRepuestosLabel(rep: RepuestoCotizacion): string | null {
  const tienda = tiendaPrecioLinea(rep);
  if (tienda) return tienda;
  const certeza = certezaDe(rep);
  // Precio escrito a mano (asumido) sin casa elegida: no inventar un chip.
  if (certeza === 'asumido' && !rep.proveedor_id) return null;
  const fuentes = fuentesDe(rep);
  if (!fuentes.length) return null;
  const nombre = nombreFuente(fuentes[0]);
  const casaSugerida = String(rep.casa_sugerida || '').trim();
  if (!nombre || (casaSugerida && nombre.toLocaleLowerCase('es-CL') === casaSugerida.toLocaleLowerCase('es-CL'))) {
    return null;
  }
  return fuentes.length > 1 ? `${nombre} +${fuentes.length - 1}` : nombre;
}

/**
 * Motivo de selección de la casa de repuestos (nuevo motor de consolidación).
 * Explica por qué se eligió esta casa: precio, disponibilidad, consolidación, etc.
 */
export function motivoSeleccionCasa(rep: RepuestoCotizacion): string | null {
  const motivo = (rep.motivo_tienda || rep.motivo_seleccion || '').trim();
  if (!motivo) return null;
  return motivo.charAt(0).toUpperCase() + motivo.slice(1);
}

/**
 * Badge que indica si este repuesto es parte de una consolidación.
 * Retorna texto del badge o null si no aplica.
 */
export function badgeConsolidacion(rep: RepuestoCotizacion): string | null {
  const motivo = (rep.motivo_seleccion || '').toLowerCase();
  if (motivo.includes('consolidación') || motivo.includes('consolidacion')) {
    return '📦 Consolidado';
  }
  return null;
}

/** Meta sin la casa: variante, marca y antigüedad. */
export function metaLineaTexto(rep: RepuestoCotizacion): string {
  const partes: string[] = [];
  const spec = (rep.especificacion || '').trim();
  if (spec) partes.push(spec);
  const marca = (rep.marca_repuesto || '').trim();
  if (marca) partes.push(marca);
  const calidad = calidadLabel(rep);
  if (calidad) partes.push(calidad);
  const pais = (rep.pais_origen || '').trim();
  if (pais) partes.push(pais);
  const edad = antigüedadLabel(rep.precio_capturado_en);
  if (edad) partes.push(edad);
  return partes.join(' · ');
}

/** Una línea de meta: variante, tienda y antigüedad, sin repetir el estado. */
export function metaLinea(rep: RepuestoCotizacion): string {
  return [metaLineaTexto(rep), casaRepuestosLabel(rep)].filter(Boolean).join(' · ');
}

/** Qué le falta a la línea para tener precio (y qué hacer). */
export function motivoSinPrecio(rep: RepuestoCotizacion): string | null {
  if (certezaDe(rep) !== 'sin_precio') return null;
  if (rep.motivo_sin_precio === 'sin_ficha' || rep.motivo_sin_precio === 'pieza_escasa') {
    return (rep.comentario || '').trim()
      || 'No hay una ficha de esta pieza para este auto. Escribe el precio de tu casa.';
  }
  if (rep.especificacion_pendiente || rep.motivo_sin_precio === 'especificacion') {
    return 'Elige el tipo para poder cotizar: el precio cambia según la variante.';
  }
  const rango = formatRangoClp(rep.precio_min_clp, rep.precio_max_clp);
  if (rango) {
    return `Aún no hay ficha de tienda. Rango de mercado ${rango}. Pulsa Buscar precio o confirma el de tu casa.`;
  }
  return 'Aún no hay ficha de tienda. Pulsa Buscar precio: consulta catálogo, historial y casas de Chile.';
}

/** Único chip de estado de la línea: qué tan firme es el precio. */
export function estadoLinea(
  rep: RepuestoCotizacion,
): { label: string; variant: 'success' | 'neutral' | 'info' | 'warning' | 'error' } {
  const certeza = certezaDe(rep);
  if (certeza === 'confirmado') return { label: 'Confirmado', variant: 'success' };
  if (certeza === 'asumido') return { label: 'Precio asumido', variant: 'neutral' };
  if (certeza === 'referencial') {
    const n = Number(rep.fuentes_n) || 0;
    return {
      label: n > 1 ? `Referencia · ${n} fuentes` : 'Referencia web',
      variant: 'info',
    };
  }
  if (rep.especificacion_pendiente || rep.motivo_sin_precio === 'especificacion') {
    return { label: 'Falta el tipo', variant: 'warning' };
  }
  return { label: 'Falta precio', variant: 'error' };
}

/**
 * Copy para el taller. En API seguimos `ficha` / `techo`.
 * Ficha = precio publicado en la tienda. Techo = el mismo con margen.
 */
export const COPY_PRECIO_TALLER = {
  seccionBanda: 'Elige qué cobrar',
  seccionSimple: 'Precio de referencia',
  deLaTienda: 'De la tienda',
  conMargen: 'Con margen',
  usarEste: 'Usar este',
  usarDeLaTienda: 'Usar el de la tienda',
  usarConMargen: 'Usar con margen',
  hintBanda:
    'De la tienda es el precio publicado. Con margen es ese precio si la casa cobra más. Hasta que elijas el precio final, el cliente ve el de margen.',
  hintForm: 'Ya está el de la tienda arriba. Cambia el monto solo si pagaste distinto.',
  confirmarHint:
    'Fija el precio de cada repuesto cobrable con tienda, margen o monto manual. Después podrás enviar la cotización.',
  clienteVeMargen: 'Hasta que elijas el precio final, el cliente ve el precio con margen, no el de la tienda.',
  usarTiendaTodas: 'Usar el de la tienda en todas',
  usarMargenTodas: 'Usar el de margen en todas',
  alertaFaltanPrecios:
    'Falta fijar el precio de uno o más repuestos. Puedes usar el de la tienda, el de margen o escribir tu monto manual.',
} as const;

/** Cómo se llama la banda según de dónde viene. */
export function etiquetaBanda(rep: RepuestoCotizacion): string {
  if (certezaDe(rep) === 'sin_precio') return 'Referencia de mercado';
  const ficha = Math.round(Number(rep.precio_marketplace_clp) || 0);
  const factor = Number(rep.factor_mercado) || 1;
  if (ficha > 0 && factor > 1) return 'Tienda – margen sugerido';
  return 'Rango real';
}

const CALIDAD_LABEL: Record<string, string> = {
  original: 'Original',
  oem: 'Equivalente OEM',
  alternativo: 'Alternativo',
};

export function calidadLabel(rep: RepuestoCotizacion | { calidad?: string } | null): string {
  const key = String(rep?.calidad || '').trim().toLowerCase();
  return CALIDAD_LABEL[key] || '';
}

export function origenOpcionLabel(op: OpcionRepuesto): string {
  if (op.es_proveedor_taller || op.fuente === 'proveedor') return 'mi casa';
  if (op.fuente === 'catalogo' || op.fuente === 'historial') return 'mis precios';
  return 'referencia web';
}

const FUENTE_GENERICA = new Set([
  ...Object.values(ETIQUETA_FUENTE),
  'Referencia',
  'Referencia web',
  'referencia web',
]);

/** Casa o tienda de la opción (Gmak), no el canal genérico. */
export function casaOpcionLabel(
  op: OpcionRepuesto,
  linea?: RepuestoCotizacion | null,
): string {
  const deTienda = nombreFuente({
    fuente: op.fuente,
    tienda: op.tienda,
    dominio: op.dominio,
  }).trim();
  if (deTienda && !FUENTE_GENERICA.has(deTienda)) return deTienda;
  const tienda = (op.tienda || '').trim();
  if (tienda && !FUENTE_GENERICA.has(tienda)) return tienda;
  if (linea) {
    const deLinea = casaRepuestosLabel(linea);
    if (deLinea) return deLinea;
  }
  return origenOpcionLabel(op);
}

export function opcionesDe(rep: RepuestoCotizacion): OpcionRepuesto[] {
  if (Array.isArray(rep.opciones) && rep.opciones.length) {
    return rep.opciones.filter((o) => o && o.id);
  }
  const alts = (rep.alternativas || []) as AlternativaRepuesto[];
  const mapa: Record<string, string> = {
    economica: 'alternativo',
    equivalente: 'oem',
    premium: 'original',
  };
  return alts.map((alt, idx) => ({
    id: `alt-${idx}`,
    nombre: alt.nombre || rep.nombre,
    marca_repuesto: alt.marca_repuesto,
    especificacion: alt.especificacion,
    calidad: mapa[String(alt.etiqueta || '')] || '',
    precio_clp: alt.precio_clp,
    fuente: 'web',
    tienda: alt.proveedor_nombre,
    url: alt.url_producto,
  }));
}

export function antigüedadLabel(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const horas = Math.round((Date.now() - d.getTime()) / 36e5);
  if (horas < 48) return null;
  const dias = Math.round(horas / 24);
  if (dias < 30) return `hace ${dias} d`;
  const meses = Math.max(1, Math.round(dias / 30));
  return `hace ${meses} ${meses === 1 ? 'mes' : 'meses'}`;
}

export type FichaInterna = {
  url: string;
  tienda: string;
  titulo: string;
  precio: number;
};

function claveFicha(url: string, tienda: string, titulo: string): string {
  const u = url.trim().toLowerCase().replace(/\/+$/, '');
  if (u) return `u:${u}`;
  return `n:${tienda.trim().toLowerCase()}|${titulo.trim().toLowerCase()}`;
}

/** Fichas de tienda que sostienen el precio (solo taller). */
export function fichasInternasDe(rep: RepuestoCotizacion): FichaInterna[] {
  const byKey = new Map<string, FichaInterna>();
  const add = (raw: Partial<FichaInterna>) => {
    const url = String(raw.url || '').trim();
    const tienda = String(raw.tienda || '').trim();
    const titulo = String(raw.titulo || '').trim();
    const precio = Math.round(Number(raw.precio) || 0);
    if (!url && !titulo) return;
    const key = claveFicha(url, tienda, titulo);
    const prev = byKey.get(key);
    byKey.set(key, {
      url: url || prev?.url || '',
      tienda: tienda || prev?.tienda || '',
      titulo: titulo || prev?.titulo || '',
      precio: precio > 0 ? precio : (prev?.precio || 0),
    });
  };

  for (const f of fuentesDe(rep)) {
    add({
      url: f.url,
      tienda: nombreFuente(f),
      titulo: f.nombre,
      precio: f.precio_clp,
    });
  }
  add({
    url: rep.url_producto,
    tienda: (rep.proveedor_nombre || rep.tienda_ml || '').trim(),
    titulo: (rep.nombre_producto || '').trim(),
    precio: rep.precio_marketplace_clp || 0,
  });
  for (const op of opcionesDe(rep)) {
    add({
      url: op.url,
      tienda: (op.tienda || '').trim(),
      titulo: (op.nombre || '').trim(),
      precio: op.precio_clp,
    });
  }
  return [...byKey.values()].filter((f) => Boolean(f.url));
}

function urlClave(url: string): string {
  return url.trim().toLowerCase().replace(/\/+$/, '');
}

export type FichaOrigenVista = {
  url: string | null;
  tienda: string;
  titulo: string;
  precio: number | null;
};

/**
 * Fichas de origen sin repetir la tienda/enlace/precio que ya están junto al cobrado.
 * Vacío si no queda ningún dato propio del taller.
 */
export function fichasOrigenSinRepetir(rep: RepuestoCotizacion): FichaOrigenVista[] {
  const urlRef = urlPrecioLinea(rep);
  const claveRef = urlRef ? urlClave(urlRef) : '';
  const nombreLinea = (rep.nombre || '').trim().toLowerCase();
  const precioLinea = Math.round(Number(
    rep.precio_verificado_clp
    ?? rep.precio_marketplace_clp
    ?? rep.precio_unitario_clp
    ?? 0,
  ) || 0);

  const vistas: FichaOrigenVista[] = [];
  for (const ficha of fichasInternasDe(rep)) {
    const repetida = Boolean(claveRef && urlClave(ficha.url) === claveRef);
    const titulo = (ficha.titulo || '').trim();
    const tituloUnico = Boolean(titulo) && titulo.toLowerCase() !== nombreLinea;
    const precioUnico = ficha.precio > 0 && ficha.precio !== precioLinea;
    if (repetida && !tituloUnico && !precioUnico) continue;
    vistas.push({
      url: repetida ? null : (ficha.url || null),
      tienda: repetida ? '' : (ficha.tienda || ''),
      titulo: tituloUnico || !repetida ? titulo : '',
      precio: precioUnico ? ficha.precio : null,
    });
  }
  return vistas;
}

const ANIO_RANGO_RE = /\b((?:19|20)\d{2})\s*[-–/a]\s*((?:19|20)\d{2})\b/i;
const COMPONENTE_EMBRAGUE_RE = /\b(prensa|plato|disco|collarin|collarín|rodamiento|piloto)\b/i;

function anioVehiculoInt(anio?: number | string | null): number | null {
  const y = Number.parseInt(String(anio || '').slice(0, 4), 10);
  if (!Number.isFinite(y) || y < 1980 || y > 2035) return null;
  return y;
}

/** Avisos si la ficha no es la misma pieza o no cubre el año del auto. */
export function avisosFichaInterna(
  rep: RepuestoCotizacion,
  fichas: FichaInterna[],
  vehiculoAnio?: number | string | null,
): string[] {
  const avisos: string[] = [];
  const linea = (rep.nombre || '').toLowerCase();
  const lineaKit = /\b(kit|juego|set)\b/.test(linea)
    || (linea.includes('embrague') && linea.includes('disco') && linea.includes('prensa'));
  const anio = anioVehiculoInt(vehiculoAnio);

  for (const f of fichas) {
    const titulo = f.titulo || '';
    const tituloLow = titulo.toLowerCase();
    if (lineaKit && !/\b(kit|juego|set)\b/.test(tituloLow) && COMPONENTE_EMBRAGUE_RE.test(tituloLow)) {
      avisos.push(`La ficha es un componente (${titulo}), no el kit de la línea.`);
    }
    if (anio != null && titulo) {
      const rango = ANIO_RANGO_RE.exec(titulo);
      if (rango) {
        const a = Number(rango[1]);
        const b = Number(rango[2]);
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        if (anio < lo || anio > hi) {
          avisos.push(`La ficha cubre ${lo}–${hi}; este auto es ${anio}.`);
        }
      }
    }
  }
  return [...new Set(avisos)];
}
