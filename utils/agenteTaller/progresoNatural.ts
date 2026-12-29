import type { PasoProgresoVivo, Respuesta } from '@/utils/agenteTaller/tipos';

const FRASES: Record<string, string> = {
  'Analizando tu solicitud': 'Revisando tu solicitud',
  'Analizando solicitud y detectando intención': 'Revisando tu solicitud',
  'Planificando pasos y revisando historial del taller': 'Revisando el historial del taller',
  'Retomando tarea con tu respuesta': 'Retomando la tarea con tu respuesta',
  'Guardando y verificando en base de datos': 'Guardando los cambios en la base de datos',
  'Guardando y verificando cambios en base de datos': 'Guardando los cambios en la base de datos',
  'Consultando patente y ficha del vehículo': 'Consultando los datos del vehículo',
  'Preparando preguntas rápidas para completar la tarea': 'Preparando unas preguntas',
  'Cotizando mano de obra y ofertas del taller': 'Calculando la cotización',
  'Cotizando repuestos, mano de obra y ofertas del taller': 'Calculando mano de obra y repuestos',
  'Preparando mensaje y documento para el cliente': 'Preparando el mensaje para el cliente',
  'Revisando pendientes y conciliaciones del taller': 'Revisando los pendientes del taller',
  'Verificando ficha e historial del vehículo': 'Verificando el historial del vehículo',
  'Ejecutando consulta y gestión en el taller': 'Revisando la información del taller',
  'Validando precios, ítems y consistencia': 'Verificando el resultado',
  'Armando tarjeta y resumen final': 'Preparando la respuesta',
  'Buscando historial del cliente en el taller': 'Buscando al cliente',
  'Revisando servicios pendientes del cliente': 'Revisando los pendientes del cliente',
  'Revisando ofertas y servicios configurados del taller': 'Revisando tu catálogo',
  'Buscando en catálogo de servicios': 'Buscando en el catálogo de servicios',
  'Verificando compatibilidad de marca y modelo': 'Verificando la compatibilidad del vehículo',
  'Revisando cotizaciones previas del taller': 'Revisando tus cotizaciones anteriores',
  'Cotizando mano de obra y repuestos reales': 'Calculando la cotización',
  'Consultando precios de referencia en tiendas': 'Buscando repuestos en tiendas',
  'Consultando agenda y operación del taller': 'Consultando la agenda del taller',
  'Consultando ingresos, costos y caja del taller': 'Consultando la caja del taller',
  'Consultando registros del taller en BD': 'Consultando la base de datos',
  'Analizando oportunidades y compatibilidad': 'Buscando oportunidades para el taller',
  'Conciliando cotización y verificando en BD': 'Conciliando la cotización',
  'Consultando memoria y reglas del taller': 'Consultando las reglas del taller',
  'Guardando regla operativa del taller': 'Guardando la regla del taller',
  'Preparando borrador de cotización': 'Preparando la cotización',
  'Armando y verificando la cotización': 'Armando y verificando la cotización',
  'Preparando propuesta de servicio para tu aprobación': 'Preparando el servicio',
  'Preparando propuesta de cita para tu aprobación': 'Preparando la cita',
  'Preparando cambio de estado de orden': 'Preparando el cambio de estado de la orden',
  'Preparando mensaje para el cliente': 'Preparando el mensaje para el cliente',
  'Preparando envío de cotización al cliente': 'Preparando el envío de la cotización',
  'Preparando registro de cliente para aprobar': 'Preparando el registro del cliente',
  'Preparando registro de vehículo para aprobar': 'Preparando el registro del vehículo',
  'Preparando orden de trabajo para aprobar': 'Preparando la orden de trabajo',
  'Preparando cambio en el taller para aprobar': 'Preparando el cambio en el taller',
  'Preparando gestión del caso para aprobar': 'Preparando la gestión del caso',
  'Iniciando análisis': 'Revisando tu solicitud',
  'Tarea encolada, iniciando plan': 'Empezando con tu solicitud',
};

export function limpiarTexto(texto: string): string {
  return (texto || '')
    .replace(/\*\*|__|`/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\bBD\b/g, 'la base de datos')
    .replace(/\s+/g, ' ')
    .trim();
}

export function etapaNatural(texto?: string): string {
  const original = (texto || '').trim().replace(/(?:…|\.\.\.)$/, '').trim();
  if (!original) return 'Revisando tu solicitud';
  if (FRASES[original]) return FRASES[original];
  if (/^reintentando\b/i.test(original)) {
    if (/busc|consult|precio|repuesto|patente/i.test(original)) return 'Reintentando la búsqueda';
    if (/guard/i.test(original)) return 'Reintentando el guardado';
    return 'Reintentando con otro enfoque';
  }
  const iter = original.match(/^Ejecutando paso (\d+) del plan$/i);
  if (iter) return Number(iter[1]) <= 1 ? 'Trabajando en tu solicitud' : 'Revisando lo que encontré';
  if (/ejecutando pasos del plan/i.test(original)) return 'Trabajando en tu solicitud';
  if (/^Ejecutando /i.test(original)) return 'Trabajando en tu solicitud';
  return limpiarTexto(original);
}

export type EtapaRealizada = { texto: string; error?: boolean };

export function etapasRealizadas(r: Respuesta): EtapaRealizada[] {
  const fuente: PasoProgresoVivo[] = r.pasosRazonamiento?.length
    ? r.pasosRazonamiento
    : r.tarea?.pasos?.length
      ? r.tarea.pasos
      : (r.pasos ?? []).map((texto) => ({ texto, estado: 'hecho' as const }));
  const etapas: EtapaRealizada[] = [];
  for (const p of fuente) {
    if (!p?.texto) continue;
    // Las iteraciones internas y la redacción inicial no agregan información a la lista final.
    if (fuente.length > 1 && (/^Ejecutando paso \d+ del plan$/i.test(p.texto) || /^iter_/.test(p.id || ''))) continue;
    const texto = etapaNatural(p.texto);
    const previo = etapas.find((e) => e.texto === texto);
    if (previo) {
      if (p.estado === 'error') previo.error = true;
      continue;
    }
    etapas.push({ texto, error: p.estado === 'error' });
  }
  return etapas;
}

export function duracionRespuesta(r: Respuesta): number | null {
  if (typeof r.duracionMs === 'number' && Number.isFinite(r.duracionMs)) {
    return Math.max(0, Math.round(r.duracionMs / 1000));
  }
  const t = r.tarea;
  if (!t) return null;
  if (typeof t.duracion_segundos === 'number' && Number.isFinite(t.duracion_segundos)) {
    return Math.max(0, Math.round(t.duracion_segundos));
  }
  const inicio = t.creado_en ? Date.parse(t.creado_en) : NaN;
  const fin = t.finalizado_en || t.actualizado_en;
  const termino = fin ? Date.parse(fin) : NaN;
  if (Number.isFinite(inicio) && Number.isFinite(termino) && termino >= inicio) {
    return Math.round((termino - inicio) / 1000);
  }
  return null;
}

export function formatoDuracion(segundos: number): string {
  if (segundos < 1) return 'menos de 1 s';
  if (segundos < 60) return `${segundos} s`;
  const min = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return resto ? `${min} min ${resto} s` : `${min} min`;
}

export function textoCorto(texto: string, max = 160): string {
  const limpio = limpiarTexto(texto);
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > 40 ? corte.slice(0, espacio) : corte).trim()}…`;
}
