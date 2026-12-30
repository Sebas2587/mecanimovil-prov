import { formatearMontoCLP } from '@/utils/formatearMontoCLP';

export type ReferenciaTiendaInput = {
  tienda_ficha?: string | null;
  url_referencia?: string | null;
  url_producto?: string | null;
  tienda_referencia?: string | null;
  proveedor_nombre?: string | null;
  tienda_ml?: string | null;
  precio_verificado_clp?: number | null;
  casa_sugerida?: string | null;
  casa_repuesto_nombre?: string | null;
  precio_verificado_en_casa?: boolean | null;
  nota_referencia?: string | null;
  precio_estimado?: boolean | null;
  ganancia_estimada?: boolean | null;
  costo_origen?: string | null;
  certeza?: string | null;
  especificacion?: string | null;
  cantidad?: number | string | null;
  precio_unitario_clp?: number | null;
};

export type ReferenciaTiendaVista = {
  url: string | null;
  tienda: string;
  precio: string;
  casaSugerida: string;
  nota: string;
};

function texto(valor: unknown): string {
  return String(valor || '').trim();
}

function esUrlHttp(url: string): boolean {
  try {
    const protocolo = new URL(url).protocol;
    return protocolo === 'http:' || protocolo === 'https:';
  } catch {
    return false;
  }
}

/** Link de la ficha que cotizó el precio. */
export function urlPrecioLinea(rep: ReferenciaTiendaInput): string | null {
  for (const crudo of [rep.url_producto, rep.url_referencia]) {
    const url = texto(crudo);
    if (url && esUrlHttp(url)) return url;
  }
  return null;
}

function mismaTienda(a: string, b: string): boolean {
  return Boolean(a) && Boolean(b) && a.toLocaleLowerCase('es-CL') === b.toLocaleLowerCase('es-CL');
}

/**
 * Tienda real del precio. Nunca casa_sugerida.
 * Cotizaciones viejas: casa_repuesto_nombre solo si no es la casa sugerida.
 */
function dominioUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
}

function compacto(t: string): string {
  return t.toLocaleLowerCase('es-CL').normalize('NFD').replace(/[^a-z0-9]/g, '');
}

export function tiendaPrecioLinea(rep: ReferenciaTiendaInput): string {
  if (texto(rep.url_producto) && texto(rep.tienda_ficha)) return texto(rep.tienda_ficha);
  if (texto(rep.url_producto)) {
    const dominio = dominioUrl(texto(rep.url_producto));
    const sugerida = texto(rep.casa_sugerida);
    const guardada = [rep.proveedor_nombre, rep.tienda_referencia, rep.tienda_ml]
      .map(texto)
      .find((t) => t && !(sugerida && mismaTienda(t, sugerida) && dominio && !compacto(dominio).includes(compacto(t))));
    if (guardada) return guardada;
    if (dominio) {
      const consolidada = texto(rep.casa_repuesto_nombre);
      if (consolidada && !mismaTienda(consolidada, sugerida) && (
        !sugerida || compacto(dominio).includes(compacto(consolidada))
      )) {
        // Datos anteriores que solo guardaron la casa junto al enlace.
        if (compacto(dominio).includes(compacto(consolidada))) return consolidada;
      }
      return dominio;
    }
  }
  const tienda = texto(rep.proveedor_nombre) || texto(rep.tienda_referencia);
  if (tienda) return tienda;
  const casaSugerida = texto(rep.casa_sugerida);
  const consolidada = texto(rep.casa_repuesto_nombre);
  if (consolidada && !mismaTienda(consolidada, casaSugerida)) return consolidada;
  return texto(rep.tienda_ml);
}

export function lineaPrecioEstimado(rep: ReferenciaTiendaInput): boolean {
  if (rep.precio_estimado === true) return true;
  if (rep.precio_estimado === false) return false;
  return texto(rep.certeza) === 'asumido' && !urlPrecioLinea(rep);
}

export function lineaGananciaEstimada(rep: ReferenciaTiendaInput): boolean {
  if (rep.ganancia_estimada === true) return true;
  if (rep.ganancia_estimada === false) return false;
  return lineaPrecioEstimado(rep);
}

/** Spec y envases. Vacío si no hay nada que agregar al nombre. */
export function textoEspecificacionLinea(rep: ReferenciaTiendaInput): string {
  const spec = texto(rep.especificacion);
  const cantidad = Number(rep.cantidad);
  const partes: string[] = [];
  if (spec) partes.push(spec);
  if (Number.isFinite(cantidad) && cantidad > 1) {
    partes.push(`${Math.round(cantidad)} un.`);
  }
  return partes.join(' · ');
}

function notaSiNoEsLaCasa(rep: ReferenciaTiendaInput, casa: string): string {
  if (rep.precio_verificado_en_casa === true) return '';
  const nota = texto(rep.nota_referencia);
  if (nota) return nota;
  if (rep.precio_verificado_en_casa !== false || !casa) return '';
  const tienda = tiendaPrecioLinea(rep);
  if (tienda && mismaTienda(tienda, casa)) return '';
  if (tienda) return `Precio referencial de ${tienda}, no verificado en ${casa}.`;
  return `Precio no verificado en ${casa}.`;
}

/** Ficha del link y casa sugerida por separado. Null si no hay nada que mostrar. */
export function vistaReferenciaTienda(rep: ReferenciaTiendaInput): ReferenciaTiendaVista | null {
  const url = urlPrecioLinea(rep);
  const tienda = tiendaPrecioLinea(rep);
  const raw = rep.precio_verificado_clp ?? rep.precio_unitario_clp;
  const precio = raw == null || !Number.isFinite(Number(raw)) || Number(raw) <= 0
    ? ''
    : formatearMontoCLP(raw);
  const sugerida = texto(rep.casa_sugerida);
  const casaSugerida = url && sugerida && !mismaTienda(sugerida, tienda) ? '' : sugerida;
  const nota = url && sugerida && !casaSugerida ? '' : notaSiNoEsLaCasa(rep, casaSugerida);
  if (!url && !tienda && !casaSugerida && !nota) return null;
  return {
    url,
    tienda,
    precio,
    casaSugerida,
    nota,
  };
}

/** Casa sugerida y nota en una sola línea. Vacío si no hay nada. */
export function textoCasaSugeridaLinea(rep: ReferenciaTiendaInput): string {
  const ref = vistaReferenciaTienda(rep);
  if (!ref) return '';
  return [ref.casaSugerida ? `Casa sugerida: ${ref.casaSugerida}` : '', ref.nota]
    .filter(Boolean)
    .join('. ');
}
