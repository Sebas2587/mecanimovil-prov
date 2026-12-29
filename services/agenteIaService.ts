import type {
  TareaAgenteDetalle,
  TareaAgenteResumen, AccionLogItem, AprendizajeAgenteItem, BloqueCotizacionDesglose, BloqueOrquestacion, BloqueUi, ComprobanteAccion, HiloResumenItem, PasoProgresoVivo, PreguntaAclaratoria, ProgresoAgenteVivo } from '@/utils/agenteTaller/tipos';
import { Platform } from 'react-native';
import type { AxiosProgressEvent } from 'axios';
import api from './api';

export type CanalAgente = 'WHATSAPP' | 'MESSENGER' | 'INSTAGRAM' | 'APP';

export type NivelInsistenciaAgente = 'bajo' | 'medio' | 'alto';
export type TonoVentasAgente = 'conservador' | 'balanceado' | 'proactivo';

export interface AgenteIaConfig {
  habilitado: boolean;
  nombre_agente?: string;
  instrucciones_personalizadas: string;
  canales_habilitados: CanalAgente[];
  mensaje_bienvenida: string;
  recargo_domicilio_clp?: number;
  nivel_insistencia?: NivelInsistenciaAgente;
  permite_estimados_historicos?: boolean;
  tono_ventas?: TonoVentasAgente;
  requiere_direccion_antes_de_cotizar?: boolean;
  consulta_casas_automatica?: boolean;
  actualizado_en?: string;
  /** false si el plan actual del taller no incluye el Agente IA (ej. Plan Básico). */
  agente_ia_disponible_en_plan?: boolean;
  /** Chats donde se apagó el agente al desactivar el master o un canal (respuesta del PATCH). */
  chats_desactivados?: number;
}

export interface ConocimientoDocumento {
  id: number;
  titulo: string;
  archivo?: string | null;
  /** URL firmada (Cloudflare R2) para abrir/ver el PDF. */
  archivo_url?: string | null;
  /** pdf | archivo | texto | otro */
  tipo?: string;
  texto_pegado?: string;
  estado_procesamiento: 'pendiente' | 'procesando' | 'listo' | 'error';
  error_detalle?: string;
  creado_en?: string;
  actualizado_en?: string;
}

export interface AgenteAprendizajeFactor {
  clave: string;
  label: string;
  peso: number;
  pct: number;
  ok?: boolean;
  detalle?: string;
}

export interface AgenteAprendizajeScore {
  score: number;
  completitud: number;
  actividad: number;
  detalle: AgenteAprendizajeFactor[];
  pendientes: string[];
  metricas?: {
    ofertas_total?: number;
    ofertas_con_precio?: number;
    mecanicos?: number;
    chunks_indexados?: number;
    chunks_con_embedding?: number;
    chunks_sin_embedding?: number;
    mensajes_procesados?: number;
    documentos_listos?: number;
  };
}

export interface AgenteSesionEstado {
  activa?: boolean;
  id?: number;
  conversation_id?: number;
  estado?: string;
  datos_capturados?: Record<string, unknown>;
  habilitado_en_chat?: boolean;
  pausado_por_taller?: boolean;
  pausado_hasta?: string | null;
  cotizacion_borrador?: number | null;
  cotizacion_borrador_id?: number | null;
  ultima_interaccion_ia?: string | null;
  agente_ia_disponible_en_plan?: boolean;
}

export interface AgenteIaActividadEvento {
  conversation_id: number;
  estado: string;
  estado_label: string;
  cliente_nombre: string;
  procesando?: boolean;
}

export interface AgenteIaActividadTaller {
  sesiones_activas_count: number;
  procesando_count: number;
  esperando_revision_count: number;
  eventos_recientes: AgenteIaActividadEvento[];
}

const agenteIaService = {
  async obtenerConfig(): Promise<AgenteIaConfig> {
    const { data } = await api.get('/agente-ia/config/');
    return data;
  },

  async actualizarConfig(payload: Partial<AgenteIaConfig>): Promise<AgenteIaConfig> {
    const { data } = await api.patch('/agente-ia/config/', payload);
    return data;
  },

  async listarDocumentos(): Promise<ConocimientoDocumento[]> {
    const { data } = await api.get('/agente-ia/documentos/');
    return data;
  },

  async crearDocumento(
    payload: {
      titulo: string;
      texto_pegado?: string;
      archivo?: { uri: string; name: string; type: string } | null;
    },
    options?: {
      onUploadProgress?: (pct: number) => void;
    },
  ): Promise<ConocimientoDocumento> {
    const form = new FormData();
    form.append('titulo', payload.titulo.slice(0, 120));
    if (payload.texto_pegado?.trim()) {
      form.append('texto_pegado', payload.texto_pegado.trim());
    }
    if (payload.archivo?.uri) {
      const name = (payload.archivo.name || 'documento.pdf').slice(0, 100);
      const type = payload.archivo.type || 'application/pdf';
      if (Platform.OS === 'web') {
        // En web hay que mandar Blob/File real; {uri,name,type} solo sirve en RN nativo.
        const res = await fetch(payload.archivo.uri);
        if (!res.ok) {
          throw new Error('No se pudo leer el archivo seleccionado.');
        }
        const blob = await res.blob();
        const webFile =
          typeof File !== 'undefined'
            ? new File([blob], name, { type: type || blob.type || 'application/pdf' })
            : blob;
        if (webFile instanceof File) {
          form.append('archivo', webFile);
        } else {
          form.append('archivo', webFile, name);
        }
      } else {
        form.append('archivo', {
          uri: payload.archivo.uri,
          name,
          type,
        } as unknown as Blob);
      }
    }

    const { data } = await api.post('/agente-ia/documentos/', form, {
      onUploadProgress: (event: AxiosProgressEvent) => {
        const total = event.total ?? 0;
        if (!total || !options?.onUploadProgress) return;
        const pct = Math.min(100, Math.round((event.loaded / total) * 100));
        options.onUploadProgress(pct);
      },
    });
    options?.onUploadProgress?.(100);
    return data;
  },

  async eliminarDocumento(id: number): Promise<void> {
    await api.delete(`/agente-ia/documentos/${id}/`);
  },

  async obtenerSesion(
    conversationId: number | string,
    signal?: AbortSignal,
  ): Promise<AgenteSesionEstado> {
    const { data } = await api.get('/agente-ia/sesion/', {
      params: { conversation_id: conversationId },
      signal,
    });
    return data;
  },

  async pausarSesion(conversationId: number | string): Promise<void> {
    await api.post('/agente-ia/pausar/', { conversation_id: conversationId });
  },

  async reanudarSesion(conversationId: number | string): Promise<void> {
    await api.post('/agente-ia/reanudar/', { conversation_id: conversationId });
  },

  async activarEnChat(
    conversationId: number | string,
    activo: boolean,
  ): Promise<AgenteSesionEstado> {
    const { data } = await api.post('/agente-ia/activar-chat/', {
      conversation_id: conversationId,
      activo,
    });
    return data;
  },

  async reindexarConocimiento(): Promise<{
    encolado: boolean;
    ofertas: number;
    solicitudes: number;
    documentos: number;
  }> {
    const { data } = await api.post('/agente-ia/reindexar/');
    return data;
  },

  async obtenerAprendizajeScore(): Promise<AgenteAprendizajeScore> {
    const { data } = await api.get('/agente-ia/aprendizaje-score/');
    return data;
  },

  async borradoresPendientes(): Promise<{
    count: number;
    results: Array<{
      sesion_id: number;
      conversation_id: number;
      cotizacion_id: number | null;
      servicio_nombre: string;
    }>;
  }> {
    const { data } = await api.get('/agente-ia/borradores-pendientes/');
    return data;
  },

  async actividadTaller(): Promise<AgenteIaActividadTaller> {
    const { data } = await api.get('/agente-ia/actividad-taller/');
    return data;
  },

  async consultarDueno(payload: {
    texto: string;
    hilo_id?: number | null;
    historial: Array<{ rol: 'dueno' | 'agente'; texto: string }>;
    /** El servidor razona con herramientas y no escribe sin confirmación. */
    modo?: 'razonamiento';
    confirmar?: string;
    run_id?: string;
  }): Promise<{
    ok: boolean;
    motor?: string;
    opciones?: string[];
    hilo_id?: number;
    hilo_titulo?: string;
    haciendo: string;
    titulo: string;
    resumen: string;
    filas: Array<{ id: string; titulo: string; detalle: string; meta: string }>;
    memoria_ids: string[];
    confirmacion?: { etiqueta: string; tipo: 'accion' | 'whatsapp'; token?: string } | null;
    permiso?: {
      tipo: 'servicio' | 'mensaje' | 'caso';
      titulo: string;
      accion_etiqueta: string;
      resumen: string;
      canal?: string;
      envio_automatico?: boolean;
      incluye_documento?: boolean;
      detalles?: Array<{ id?: string; titulo: string; detalle?: string; meta?: string }>;
      token?: string;
    } | null;
    abrir_whatsapp?: { telefono: string; texto: string; auto_abrir?: boolean } | null;
    link_publico?: string | null;
    pdf_url?: string | null;
    documento_url?: string | null;
    enlace?: {
      url?: string;
      cotizacion_id: number;
      busqueda_pendiente?: boolean;
      titulo?: string;
      descripcion?: string;
      es_borrador?: boolean;
    } | null;
    pasos?: Array<{ texto: string; estado: 'hecho' | 'ahora' }>;
    siguiente?: string;
    bloques_ui?: BloqueUi[];
    comprobante?: ComprobanteAccion | null;
    orquestacion?: BloqueOrquestacion | null;
    cotizacion?: BloqueCotizacionDesglose | null;
    preguntas_aclaratorias?: PreguntaAclaratoria[];
    pasos_razonamiento?: PasoProgresoVivo[];
    traza_fases?: string[];
    tarea?: TareaAgenteResumen | null;
    error?: string;
  }> {
    // Razonar en varios pasos y buscar precios toma más que una consulta normal.
    const { data } = await api.post('/agente-ia/dueno/', payload, payload.modo ? { timeout: 180_000 } : undefined);
    return data;
  },

  async obtenerProgresoDueno(runId: string): Promise<ProgresoAgenteVivo> {
    const { data } = await api.get('/agente-ia/dueno/progreso/', {
      params: { run_id: runId },
      timeout: 8_000,
    });
    return data;
  },

  async listarTareasDueno(params?: {
    hilo_id?: number;
    estado?: string;
    limit?: number;
  }): Promise<{ tareas: TareaAgenteResumen[]; activas_count: number; total: number }> {
    const { data } = await api.get('/agente-ia/dueno/tareas/', {
      params,
      timeout: 12_000,
    });
    return data;
  },

  async obtenerTareaDueno(tareaId: number): Promise<TareaAgenteDetalle> {
    const { data } = await api.get(`/agente-ia/dueno/tareas/${tareaId}/`, {
      timeout: 12_000,
    });
    return data;
  },

  async capacidades(): Promise<{ razonamiento?: boolean; tool_calling_nativo?: boolean; version?: number }> {
    const { data } = await api.get('/agente-ia/capacidades/');
    return data;
  },

  async listarHilosDueno(): Promise<HiloResumenItem[]> {
    const { data } = await api.get('/agente-ia/dueno/hilos/');
    return data;
  },

  async crearHiloDueno(titulo?: string): Promise<HiloResumenItem> {
    const { data } = await api.post('/agente-ia/dueno/hilos/', titulo ? { titulo } : {});
    return data;
  },

  async obtenerHiloDueno(hiloId: number): Promise<{
    id: number;
    titulo: string;
    creado_en?: string;
    actualizado_en?: string;
    mensajes: Array<{
      id: number;
      rol: 'dueno' | 'agente';
      texto: string;
      creado_en?: string;
      vista?: {
        titulo?: string;
        resumen?: string;
        filas?: Array<{ id: string; titulo: string; detalle: string; meta: string }>;
        bloques_ui?: BloqueUi[];
        comprobante?: ComprobanteAccion | null;
        orquestacion?: BloqueOrquestacion | null;
        tarea?: TareaAgenteResumen | null;
        preguntas_aclaratorias?: PreguntaAclaratoria[];
        pasos_razonamiento?: PasoProgresoVivo[];
        confirmacion?: { etiqueta: string; tipo: 'accion' | 'whatsapp' } | null;
        link_publico?: string | null;
        pdf_url?: string | null;
        documento_url?: string | null;
        enlace?: {
          url?: string;
          cotizacion_id: number;
          busqueda_pendiente?: boolean;
          titulo?: string;
          descripcion?: string;
          es_borrador?: boolean;
        } | null;
        pasos?: Array<{ texto: string; estado: 'hecho' | 'ahora' }>;
        siguiente?: string;
      };
    }>;
    acciones?: AccionLogItem[];
  }> {
    const { data } = await api.get(`/agente-ia/dueno/hilos/${hiloId}/`);
    return data;
  },

  async listarAccionesDueno(params?: { entidad?: string; hilo_id?: number }): Promise<AccionLogItem[]> {
    const { data } = await api.get('/agente-ia/dueno/acciones/', { params });
    return data;
  },

  async listarAprendizajesDueno(): Promise<AprendizajeAgenteItem[]> {
    const { data } = await api.get('/agente-ia/dueno/aprendizajes/');
    return data;
  },

  async eliminarAprendizajeDueno(id: number): Promise<void> {
    await api.delete(`/agente-ia/dueno/aprendizajes/${id}/`);
  },

  async listarAlertasDueno(enfoque?: string): Promise<{
    total: number;
    alertas: AlertaProactivaItem[];
    generada_en: string;
  }> {
    const { data } = await api.get('/agente-ia/dueno/alertas/', {
      params: enfoque ? { enfoque } : undefined,
    });
    return data;
  },

  async descartarAlertaDueno(alertaId: string): Promise<{
    ok: boolean;
    alerta_id: string;
    descartada_en: string;
  }> {
    const { data } = await api.post('/agente-ia/dueno/alertas/descartar/', {
      alerta_id: alertaId,
    });
    return data;
  },

  async conciliarCotizacionDueno(
    cotizacionId: number,
    payload: ConciliarCotizacionPayload,
  ): Promise<ConciliarCotizacionResponse> {
    const { data } = await api.post(
      `/agente-ia/dueno/cotizaciones/${cotizacionId}/conciliar/`,
      payload,
    );
    return data;
  },
};

export type AccionConciliacion =
  | 'realizado_fuera_app'
  | 'agendado_whatsapp'
  | 'cancelado_cliente'
  | 'posponer';

export interface ConciliarCotizacionPayload {
  accion: AccionConciliacion;
  monto_real_clp?: number;
  fecha_cita?: string;
  hora_cita?: string;
  motivo?: string;
  dias_posponer?: number;
}

export interface ConciliarCotizacionResponse {
  ok: boolean;
  cotizacion_id: number;
  accion: AccionConciliacion;
  requiere_fecha_hora?: boolean;
  estado_conciliacion?: string;
  estado_cotizacion?: string;
  monto_real_clp?: number;
  cita_id?: number | null;
  cobro_caja_id?: string;
  pospuesto_hasta?: string;
  evidencia_verificacion?: string;
  mensaje?: string;
}

export interface AlertaProactivaItem {
  id: string;
  categoria:
    | 'especializacion'
    | 'repuestos_compartidos'
    | 'precios'
    | 'seguimiento'
    | 'operacion'
    | 'conciliacion';
  prioridad: 'alta' | 'media' | 'baja';
  titulo: string;
  resumen: string;
  fundamento: string;
  datos_evidencia?: Record<string, unknown>;
  modelos_compatibles?: string[];
  sistemas_compartidos?: string[];
  accion_sugerida: {
    etiqueta: string;
    prompt: string;
  };
}

export default agenteIaService;
