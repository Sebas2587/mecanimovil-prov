/** Conversación del Agente del taller: razona el servidor, aquí solo se presenta. */
import agenteIaService from '@/services/agenteIaService';
import cotizacionCanalService from '@/services/cotizacionCanalService';
import { filasBorrador } from '@/utils/asistenteTaller/agenteConsulta';
import type { Respuesta, Turno } from '@/utils/agenteTaller/tipos';

export type Sesion = {
  hiloId: number | null;
  /** Conservado por compatibilidad; el motor v2 del servidor siempre está habilitado. */
  razona: boolean | null;
};

export const sesionNueva = (): Sesion => ({ hiloId: null, razona: true });

export type Historial = Array<{ rol: 'dueno' | 'agente'; texto: string }>;

function extraerDetalleError(error: unknown): string {
  const err = error as {
    response?: { status?: number; data?: { detail?: string; error?: string; resumen?: string } };
    message?: string;
    code?: string;
  };
  const data = err?.response?.data;
  const msgServidor = data?.resumen || data?.error || data?.detail;
  if (typeof msgServidor === 'string' && msgServidor.trim()) {
    return msgServidor.trim();
  }
  const status = err?.response?.status;
  if (status === 403) return 'Tu usuario no tiene permisos para usar el Agente del taller.';
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión e intenta de nuevo.';
  if (status && status >= 500) return `El servidor devolvió un error (${status}). Intenta de nuevo en unos segundos.`;
  if (err?.code === 'ECONNABORTED') return 'El agente tardó demasiado en responder. Intenta de nuevo.';
  return 'No pude conectar con el agente del servidor. Intenta otra vez.';
}

export async function preguntar(
  sesion: Sesion,
  texto: string,
  historial: Historial,
  confirmar?: string,
  runId?: string,
): Promise<Respuesta> {
  try {
    const r = await agenteIaService.consultarDueno({
      texto,
      hilo_id: sesion.hiloId,
      historial,
      modo: 'razonamiento',
      confirmar,
      ...(runId ? { run_id: runId } : {}),
    });
    sesion.razona = true;
    if (r.hilo_id) sesion.hiloId = r.hilo_id;
    let filas = r.filas ?? [];
    const cotizacionId = r.enlace?.cotizacion_id;
    if (cotizacionId && r.enlace?.busqueda_pendiente) {
      try {
        filas = filasBorrador(await cotizacionCanalService.esperarPreciosWeb(cotizacionId));
      } catch {
        /* Queda el desglose que el borrador alcanzó a armar. */
      }
    }
    const pasos = Array.from(new Set((r.pasos ?? []).map((p) => p.texto).filter(Boolean)));
    const permiso = r.permiso
      ? {
          tipo: r.permiso.tipo,
          titulo: r.permiso.titulo,
          accionEtiqueta: r.permiso.accion_etiqueta || r.confirmacion?.etiqueta || 'Aprobar',
          resumen: r.permiso.resumen || r.resumen || '',
          canal: r.permiso.canal,
          envioAutomatico: r.permiso.envio_automatico,
          ...(r.permiso.incluye_documento ? { incluyeDocumento: true } : {}),
          detalles: (r.permiso.detalles ?? filas).map((f) => ({
            titulo: f.titulo,
            detalle: f.detalle,
            meta: f.meta,
          })),
          token: r.permiso.token || r.confirmacion?.token,
        }
      : undefined;
    return {
      titulo: r.titulo && r.titulo !== 'Agente del taller' ? r.titulo : undefined,
      texto: r.resumen || r.error || 'El agente no devolvió respuesta.',
      filas: permiso ? [] : filas.map((f) => ({ titulo: f.titulo, detalle: f.detalle, meta: f.meta })),
      bloquesUi: (() => {
        const base = Array.isArray(r.bloques_ui) ? [...r.bloques_ui] : [];
        if (r.cotizacion && !base.some((b) => b.tipo === 'cotizacion_desglose')) {
          base.unshift(r.cotizacion);
        }
        return base.length ? base : undefined;
      })(),
      comprobante: r.comprobante || undefined,
      orquestacion: r.orquestacion || undefined,
      cotizacion: r.cotizacion || undefined,
      preguntasAclaratorias: Array.isArray(r.preguntas_aclaratorias) && r.preguntas_aclaratorias.length
        ? r.preguntas_aclaratorias
        : undefined,
      pasosRazonamiento: Array.isArray(r.pasos_razonamiento) && r.pasos_razonamiento.length
        ? r.pasos_razonamiento
        : undefined,
      tarea: r.tarea || undefined,
      pasos,
      siguiente: r.siguiente || undefined,
      opciones: r.ok === false
        ? [{ etiqueta: 'Reintentar', envia: texto }]
        : (r.opciones ?? []).map((o) => ({ etiqueta: o, envia: o })),
      permiso,
      confirmacion: r.confirmacion
        ? { etiqueta: r.confirmacion.etiqueta, token: r.confirmacion.token }
        : undefined,
      whatsapp: r.abrir_whatsapp
        ? {
            telefono: r.abrir_whatsapp.telefono,
            texto: r.abrir_whatsapp.texto,
            ...(r.abrir_whatsapp.auto_abrir ? { autoAbrir: true } : {}),
          }
        : undefined,
      linkPublico: r.link_publico || undefined,
      pdfUrl: r.pdf_url || undefined,
      documentoUrl: r.documento_url || undefined,
      enlace: cotizacionId ? { etiqueta: 'Abrir cotización', ruta: `/cotizacion-canal/${cotizacionId}` } : undefined,
    };
  } catch (error) {
    const detalleErr = confirmar
      ? 'No recibí respuesta al confirmar. Revisa Mis servicios o tu agenda antes de repetirlo, para no duplicar.'
      : extraerDetalleError(error);
    return {
      texto: detalleErr,
      tarea: {
        run_id: runId || `err-${Date.now()}`,
        estado: 'fallida',
        estado_etiqueta: 'Falló',
        titulo: confirmar ? 'Confirmación sin respuesta' : 'Tarea interrumpida',
        motivo_cierre: detalleErr,
      },
      enlace: confirmar ? { etiqueta: 'Abrir Mis servicios', ruta: '/mis-servicios' } : undefined,
      opciones: confirmar ? undefined : [{ etiqueta: 'Reintentar', envia: texto }],
    };
  }
}

export async function cargarHilo(sesion: Sesion, hiloId: number): Promise<Turno[]> {
  const detalle = await agenteIaService.obtenerHiloDueno(hiloId);
  sesion.hiloId = detalle.id;
  sesion.razona = true;
  const turnos: Turno[] = [];
  let actual: Turno | null = null;
  for (const m of detalle.mensajes ?? []) {
    if (m.rol === 'dueno') {
      actual = { id: `h-${m.id}`, pedido: m.texto };
      turnos.push(actual);
    } else {
      const v = m.vista ?? {};
      const resp: Respuesta = {
        titulo: v.titulo && v.titulo !== 'Agente del taller' ? v.titulo : undefined,
        texto: v.resumen || m.texto,
        filas: (v.filas ?? []).map((f) => ({ titulo: f.titulo, detalle: f.detalle, meta: f.meta })),
        bloquesUi: Array.isArray(v.bloques_ui) ? v.bloques_ui : undefined,
        comprobante: v.comprobante || undefined,
        orquestacion: v.orquestacion || undefined,
        tarea: v.tarea || undefined,
        preguntasAclaratorias: Array.isArray(v.preguntas_aclaratorias) && v.preguntas_aclaratorias.length
          ? v.preguntas_aclaratorias
          : undefined,
        pasosRazonamiento: Array.isArray(v.pasos_razonamiento) && v.pasos_razonamiento.length
          ? v.pasos_razonamiento
          : undefined,
        pasos: Array.from(new Set((v.pasos ?? []).map((p) => p.texto).filter(Boolean))),
        siguiente: v.siguiente || undefined,
        linkPublico: v.link_publico || undefined,
        pdfUrl: v.pdf_url || undefined,
        documentoUrl: v.documento_url || undefined,
        enlace: v.enlace?.cotizacion_id
          ? { etiqueta: 'Abrir cotización', ruta: `/cotizacion-canal/${v.enlace.cotizacion_id}` }
          : undefined,
      };
      if (actual && !actual.respuesta) {
        actual.respuesta = resp;
      } else {
        turnos.push({ id: `h-${m.id}`, pedido: '', respuesta: resp });
      }
      actual = null;
    }
  }
  return turnos;
}
