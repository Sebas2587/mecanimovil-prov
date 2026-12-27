/** Conversación del Agente del taller: razona el servidor, aquí solo se presenta. */
import agenteIaService from '@/services/agenteIaService';
import cotizacionCanalService from '@/services/cotizacionCanalService';
import { filasBorrador } from '@/utils/asistenteTaller/agenteConsulta';
import { soloConsulta } from '@/utils/agenteTaller/guardia';
import type { Respuesta } from '@/utils/agenteTaller/tipos';

export type Sesion = {
  hiloId: number | null;
  /** `null` mientras no se sabe si el servidor sabe pedir confirmación. */
  razona: boolean | null;
};

export const sesionNueva = (): Sesion => ({ hiloId: null, razona: null });

export type Historial = Array<{ rol: 'dueno' | 'agente'; texto: string }>;

async function detectar(sesion: Sesion): Promise<boolean> {
  if (sesion.razona !== null) return sesion.razona;
  try {
    sesion.razona = Boolean((await agenteIaService.capacidades()).razonamiento);
  } catch (error) {
    // Solo un 404 es definitivo; otro fallo se vuelve a preguntar.
    if ((error as { response?: { status?: number } })?.response?.status === 404) sesion.razona = false;
    return false;
  }
  return sesion.razona;
}

const PENDIENTE: Respuesta = {
  titulo: 'Todavía no puedo hacer cambios',
  texto: 'Para crear o modificar servicios y escribir a clientes desde aquí falta activar la actualización del servidor. No cambié ni envié nada. Mientras tanto puedo responder consultas, y los cambios se hacen en Mis servicios.',
  enlace: { etiqueta: 'Abrir Mis servicios', ruta: '/mis-servicios' },
  opciones: [{ etiqueta: '¿Qué servicios tengo?', envia: '¿Qué servicios tengo configurados?' }],
};

export async function preguntar(
  sesion: Sesion,
  texto: string,
  historial: Historial,
  confirmar?: string,
): Promise<Respuesta> {
  const razona = await detectar(sesion);
  if (!razona && !soloConsulta(texto)) return PENDIENTE;
  try {
    const r = await agenteIaService.consultarDueno({
      texto,
      hilo_id: sesion.hiloId,
      historial,
      modo: 'razonamiento',
      confirmar,
    });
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
      pasos,
      siguiente: r.siguiente || undefined,
      opciones: (r.opciones ?? []).map((o) => ({ etiqueta: o, envia: o })),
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
  } catch {
    return {
      texto: confirmar
        ? 'No recibí respuesta al confirmar. Revisa Mis servicios antes de repetirlo, para no duplicar.'
        : 'El agente del servidor no respondió. Intenta otra vez.',
      enlace: confirmar ? { etiqueta: 'Abrir Mis servicios', ruta: '/mis-servicios' } : undefined,
      opciones: confirmar ? undefined : [{ etiqueta: 'Reintentar', envia: texto }],
    };
  }
}
