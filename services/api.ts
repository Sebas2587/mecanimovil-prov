import axios from 'axios';
import { Platform } from 'react-native';
import { deleteItem, getItem, setItem } from '@/utils/authStorage';
import {
  clearAuthTokenCache,
  persistAuthToken,
  resolveAuthToken,
  waitForAuthHydration,
} from '@/utils/authTokenCache';
import { clearEstadoProveedorCache } from '@/utils/auth/estadoProveedorCache';
import { fetchAllPaginated } from '@/utils/fetchPaginated';
import ServerConfig from './serverConfig';
import logger from '@/utils/logger';

// Configuración dinámica del servidor
const serverConfig = ServerConfig.getInstance();

// Inicializar configuración del servidor
let isInitialized = false;
let initializationPromise: Promise<boolean> | null = null;

/**
 * Inicializa la configuración del servidor si no está inicializada
 */
async function ensureInitialized(): Promise<void> {
  if (isInitialized) {
    return;
  }

  // Si ya hay una inicialización en progreso, esperar a que termine
  if (initializationPromise) {
    await initializationPromise;
    return;
  }

  // Crear nueva promesa de inicialización
  initializationPromise = serverConfig.initialize();

  try {
    await initializationPromise;
    isInitialized = true;
    // Log solo en desarrollo (__DEV__), nunca en producción (APK)
    if (__DEV__) {
      logger.log('✅ Configuración del servidor inicializada correctamente');
    }
  } catch (error) {
    // Log solo en desarrollo
    if (__DEV__) {
      logger.error('❌ Error en inicialización del servidor (detalles solo en desarrollo):', error);
    }
    // Continuar con configuración fallback
    isInitialized = true;
  } finally {
    initializationPromise = null;
  }
}

// Función para obtener la URL base dinámicamente
const getBaseURL = async (): Promise<string> => {
  await ensureInitialized();
  const baseURL = await serverConfig.getBaseURL();
  // Log solo en desarrollo
  if (__DEV__) {
    logger.log(`🌐 Configurando API con URL: ${baseURL}`);
  }
  return baseURL;
};

// Función para obtener la URL base de medios
const getMediaBaseURL = async (): Promise<string> => {
  await ensureInitialized();
  return await serverConfig.getMediaBaseURL();
};

// Crear instancia de axios con configuración dinámica
const createAPIInstance = async () => {
  const baseURL = await getBaseURL();
  if (__DEV__) {
    logger.log(`🌐 Configurando API con URL: ${baseURL}`);
  }

  return axios.create({
    baseURL,
    timeout: 30000, // 30 segundos - aumentado para operaciones pesadas como iniciar servicio
    // NO incluir configuración global que pueda interferir con FormData
  });
};

// Variable para almacenar la instancia de API
let apiInstance: any = null;

// Función para obtener la instancia de API
const getAPI = async () => {
  if (!apiInstance) {
    const baseURL = await getBaseURL();
    // El log ya se hace en getBaseURL, no duplicar aquí - solo si es necesario en desarrollo
    if (__DEV__) {
      logger.log(`🌐 Instancia de API creada con URL: ${baseURL}`);
    }

    apiInstance = axios.create({
      baseURL,
      // 30s: listas de órdenes / Render cold start / redes móviles lentas (antes 10s causaba timeouts falsos)
      timeout: 30000,
      // NO incluir configuración global que pueda interferir con FormData
    });

    // Configurar interceptores después de crear la instancia
    setupInterceptors(apiInstance);
  }
  return apiInstance;
};

// Función para configurar interceptores
const setupInterceptors = (api: any) => {
  // Interceptor para agregar token de autenticación - CORREGIDO
  api.interceptors.request.use(
    async (config: any) => {
      // Agregar header de ngrok si es necesario (para evitar warning de ngrok-free.app)
      if (config.baseURL && (config.baseURL.includes('ngrok-free.app') || config.baseURL.includes('ngrok.io'))) {
        config.headers['ngrok-skip-browser-warning'] = 'true';
      }

      // No agregar token para endpoints públicos
      const publicEndpoints = [
        '/usuarios/usuarios/', // registro
        '/usuarios/login/', // login (usuarios)
        '/usuarios/login-proveedor/', // login (proveedores)
        '/usuarios/google-login-proveedor/', // Google login proveedores
        '/usuarios/login-codigo/solicitar/', // OTP email request
        '/usuarios/login-codigo/verificar/', // OTP email verify
        '/usuarios/registro-taller-v7/solicitar-codigo/', // registro v7: código a correo nuevo
        '/usuarios/registro-taller-v7/verificar-codigo/', // registro v7: verificar código
        '/usuarios/invitaciones/validar/', // validar invitación equipo
        '/usuarios/invitaciones/aceptar/', // aceptar invitación equipo
        '/usuarios/vapid-public-key/', // Web Push: la clave es pública (AllowAny)
      ];

      const isPublicEndpoint = publicEndpoints.some(endpoint =>
        config.url?.includes(endpoint)
      );

      // Detectar si es FormData (subida de archivos)
      const isFormData = config.data instanceof FormData;

      // CRÍTICO: Para FormData, NO configurar Content-Type manualmente
      // React Native y axios lo maneja automáticamente
      if (!isFormData) {
        const method = String(config.method || 'get').toLowerCase();
        // GET/HEAD con Content-Type: application/json fuerza preflight CORS innecesario.
        if (method !== 'get' && method !== 'head' && method !== 'options') {
          if (!config.headers['Content-Type']) {
            config.headers['Content-Type'] = 'application/json';
          }
        }
      } else {
        // Para FormData, ELIMINAR cualquier Content-Type manual
        delete config.headers['Content-Type'];
      }

      // Agregar token de autenticación
      if (!isPublicEndpoint) {
        try {
          await waitForAuthHydration();
          const token = await resolveAuthToken();
          if (!token) {
            const err = new axios.CanceledError('Sin sesión activa');
            (err as { code?: string }).code = 'ERR_NO_AUTH';
            return Promise.reject(err);
          }
          config.headers.Authorization = `Token ${token}`;
        } catch (error) {
          if (axios.isCancel(error)) {
            return Promise.reject(error);
          }
          // Log solo en desarrollo
          if (__DEV__) {
            logger.error('❌ Error obteniendo token (detalles solo en desarrollo):', error);
          }
        }
      }

      return config;
    },
    (error: any) => {
      // Log solo en desarrollo - este error se manejará apropiadamente en los callers
      if (__DEV__) {
        logger.log('❌ Error en request interceptor (detalles solo en desarrollo):', error);
      }
      return Promise.reject(error);
    }
  );

  // Interceptor para manejar respuestas
  api.interceptors.response.use(
    (response: any) => {
      return response;
    },
    async (error: any) => {
      const cfg = error.config;
      const st = error.response?.status;
      const m = (cfg?.method || 'get').toString().toLowerCase();
      // 503 por BD/Render suele ser transitorio; reintentar GET evita pantallas vacías
      if (st === 503 && cfg && m === 'get') {
        const k = '_retry503Attempts';
        const n = (cfg[k] as number | undefined) || 0;
        if (n < 2) {
          cfg[k] = n + 1;
          const delayMs = 400 * (n + 1);
          if (__DEV__) {
            logger.log(`🔁 Reintento ${n + 1}/2 tras 503 (GET) ${cfg.url} — ${delayMs}ms`);
          }
          await new Promise<void>((r) => setTimeout(r, delayMs));
          return api.request(cfg);
        }
      }

      if (error.response?.status === 401) {
        // Verificar si hay token - si no hay, es normal (no hay sesión)
        try {
          const token = await getItem('authToken');
          if (!token) {
            // No hay token, no es un error crítico - solo log informativo (solo en desarrollo)
            if (__DEV__) {
              logger.warn('⚠️ Error 401 sin token en:', error.config?.url, '- No hay sesión activa');
            }
            // Retornar error silenciosamente para que el caller lo maneje
            return Promise.reject(error);
          }
        } catch (tokenError) {
          // Error obteniendo token, asumir que no hay sesión
          if (__DEV__) {
            logger.warn('⚠️ Error 401 sin token en:', error.config?.url, '- No hay sesión activa');
          }
          return Promise.reject(error);
        }
        // Hay token pero expiró - limpiar tokens inmediatamente
        // Log solo en desarrollo
        if (__DEV__) {
          logger.warn('❌ Error 401 detectado con token existente en:', error.config?.url);
          logger.log('🧹 Limpiando tokens expirados...');
        }
        try {
          await clearAuthTokenCache();
          await deleteItem('userData');
          await clearEstadoProveedorCache();
          if (__DEV__) {
            logger.log('✅ Tokens limpiados correctamente');
          }
        } catch (cleanupError) {
          // Log solo en desarrollo
          if (__DEV__) {
            logger.error('❌ Error limpiando tokens (detalles solo en desarrollo):', cleanupError);
          }
        }
        // El AuthContext detectará el cambio y limpiará el estado
      } else if (
        error.code === 'ECONNABORTED' ||
        (typeof error.message === 'string' && error.message.toLowerCase().includes('timeout'))
      ) {
        if (__DEV__) {
          logger.log('⏱️ Timeout de solicitud HTTP:', error.config?.url, '—', error.message);
        }
      } else if (error.code === 'NETWORK_ERROR' || error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
        if (__DEV__) {
          logger.log('🔄 Error de red en:', error.config?.url, '—', error.code || error.message);
        }
        const isProductionUrl = error.config?.baseURL?.includes('onrender.com') ||
          error.config?.baseURL?.includes('render.com');
        if (!isProductionUrl && (error.code === 'ECONNREFUSED' || error.code === 'ERR_NETWORK')) {
          try {
            await serverConfig.recheckConnection();
            apiInstance = null;
            if (__DEV__) {
              logger.log('✅ Configuración del servidor actualizada (desarrollo)');
            }
          } catch (recheckError) {
            if (__DEV__) {
              logger.error('❌ Error al verificar reconexión:', recheckError);
            }
          }
        }
      } else {
        // Log solo en desarrollo - estos errores se manejarán apropiadamente en los callers
        if (__DEV__) {
          logger.log('❌ Error en respuesta (detalles solo en desarrollo):', {
            status: error.response?.status,
            url: error.config?.url,
            message: error.message
          });
        }
      }

      return Promise.reject(error);
    }
  );
};

// Tipos para TypeScript
export interface RegistroUsuario {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  telefono?: string;
  acepta_terminos?: boolean;
}

export interface LoginCredentials {
  username: string;
  password: string;
  acepta_terminos?: boolean;
}

export interface PerfilTaller {
  nombre: string;
  rut: string;
  direccion: string;
  descripcion: string;
  telefono?: string;
}

export interface PerfilMecanico {
  nombre: string;
  dni: string;
  experiencia_anos: number;
  descripcion: string;
  telefono?: string;
}

export interface MarcaVehiculo {
  id: number;
  nombre: string;
  logo?: string;
}

/** Permisos de gestión que el mandante otorga a un supervisor. */
export interface PermisosSupervisor {
  servicios?: boolean;
  mecanicos?: boolean;
  horarios?: boolean;
  agenda?: boolean;
  zonas_cobertura?: boolean;
  finanzas?: boolean;
  cotizaciones?: boolean;
  cobros?: boolean;
}

export interface EstadoProveedor {
  tiene_perfil: boolean;
  tipo_proveedor?: 'taller' | 'mecanico';
  /** Rol del usuario dentro del taller: dueño (mandante), supervisor o mecánico del equipo. */
  rol_taller?: 'mandante' | 'supervisor' | 'mecanico';
  /** Permisos del supervisor (null/undefined para el mandante, que tiene acceso total). */
  permisos?: PermisosSupervisor | null;
  /** ID del MiembroTaller cuando la sesión es de mecánico del equipo. */
  miembro_id?: number | null;
  /** Nombre del miembro cuando la sesión es de mecánico del equipo. */
  miembro_nombre?: string | null;
  /** Modalidad del mecánico del equipo (en_taller / a_domicilio / ambas). */
  miembro_modalidad_tecnico?: 'en_taller' | 'a_domicilio' | 'ambas' | null;
  miembro_modalidad_display?: string | null;
  miembro_especialidades?: Array<{ id: number; nombre: string }>;
  /** Cobertura de marcas: especialista en marcas específicas o multimarca */
  tipo_cobertura_marca?: 'especialista' | 'multimarca';
  nombre?: string;
  estado_verificacion: 'pendiente' | 'en_revision' | 'aprobado' | 'rechazado';
  verificado: boolean;
  onboarding_iniciado?: boolean;
  onboarding_completado: boolean;
  fecha_registro?: string;
  fecha_verificacion?: string | null;
  activo: boolean;
  necesita_onboarding?: boolean;
  /** ID del Taller o MecanicoDomicilio del proveedor autenticado. */
  proveedor_id?: number;
  datos_proveedor?: {
    descripcion?: string;
    foto_perfil?: string | null;
    politicas_cotizacion?: string;
    dias_validez_cotizacion?: number;
    telefono?: string;
    direccion?: string;
    ubicacion_lat?: number;
    ubicacion_lng?: number;
    tipo_cobertura_marca?: 'especialista' | 'multimarca';
    margen_ganancia_pct?: number | null;
    modalidad_atencion?: 'en_taller' | 'a_domicilio' | 'ambas';
    direccion_fisica?: {
      direccion_completa?: string;
      calle?: string;
      numero?: string;
      comuna?: string;
      ciudad?: string;
      region?: string;
    };
    calificacion_promedio: number;
    numero_de_calificaciones: number;
  };
}

// Tipos para nuevos servicios
export interface DocumentoOnboarding {
  id?: number;
  tipo_documento: string;
  archivo: string;
  nombre_original?: string;
  fecha_subida?: string;
  verificado?: boolean;
  comentarios_verificacion?: string;
}

export interface TipoDocumento {
  key: string;
  label: string;
}

export interface CategoriaServicio {
  id: number;
  nombre: string;
  descripcion?: string;
}

// Servicios de autenticación
export const authAPI = {
  // Registro de usuario
  registro: async (datos: RegistroUsuario) => {
    try {
      const api = await getAPI();

      // Log solo en desarrollo
      if (__DEV__) {
        logger.log('📝 Enviando registro a:', '/usuarios/usuarios/');
        logger.log('📝 Datos de registro:', { ...datos, password: '***' });
      }

      const response = await api.post('/usuarios/usuarios/', datos);

      if (__DEV__) {
        logger.log('✅ Registro exitoso:', response.status);
      }

      return response.data;
    } catch (error: any) {
      // Log detallado solo en desarrollo
      if (__DEV__) {
        logger.error('❌ Error en registro API:', {
          message: error.message,
          status: error.response?.status,
          code: error.code,
          data: error.response?.data
        });
      }

      // Re-lanzar el error para que AuthContext lo maneje
      throw error;
    }
  },

  // Login - Usa fetch() directo para máxima compatibilidad con iOS
  login: async (credenciales: LoginCredentials) => {
    if (__DEV__) {
      logger.log('🚀 Iniciando login proveedor:', credenciales.username);
    }

    const baseURL = await getBaseURL();
    const loginUrl = `${baseURL.replace(/\/$/, '')}/usuarios/login-proveedor/`;

    // Diagnóstico de conectividad (solo dev nativo)
    if (__DEV__ && Platform.OS !== 'web') {
      logger.log('🩺 Diagnóstico de red antes de login...');
      const probes = [
        { label: 'Google HTTPS', url: 'https://www.google.com/generate_204' },
        { label: 'Render GET', url: `${baseURL.replace(/\/$/, '')}/hello/` },
      ];
      for (const probe of probes) {
        const t0 = Date.now();
        try {
          const ctrl = new AbortController();
          const tm = setTimeout(() => ctrl.abort(), 10000);
          const r = await fetch(probe.url, {
            method: 'GET',
            signal: ctrl.signal,
            headers: { Accept: '*/*' },
            mode: 'no-cors',
          });
          clearTimeout(tm);
          logger.log(`  ✅ ${probe.label}: HTTP ${r.status} (${Date.now() - t0}ms)`);
        } catch (e: any) {
          logger.log(`  ❌ ${probe.label}: ${e.name} ${e.message} (${Date.now() - t0}ms)`);
        }
      }
    }

    const maxAttempts = 3;
    let lastError: any;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (attempt > 1) {
        const delay = attempt * 2000;
        if (__DEV__) {
          logger.log(`🔁 Reintento login ${attempt}/${maxAttempts} en ${delay}ms...`);
        }
        await new Promise(r => setTimeout(r, delay));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);

      try {
        if (__DEV__) {
          logger.log(`📡 [Intento ${attempt}] POST ${loginUrl}`);
        }

        const response = await fetch(loginUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(credenciales),
          signal: controller.signal,
        });

        clearTimeout(timer);
        const data = await response.json();

        if (__DEV__) {
          logger.log(`📡 [Intento ${attempt}] HTTP ${response.status}`);
        }

        if (!response.ok) {
          const serverMsg =
            data.detail ||
            data.non_field_errors?.[0] ||
            data.error ||
            `Error ${response.status}`;
          const error: any = new Error(serverMsg);
          error.response = { status: response.status, data };
          error.code = `HTTP_${response.status}`;
          throw error;
        }

        if (data.token) {
          await persistAuthToken(data.token);
          await setItem('userData', JSON.stringify(data.user));
          if (__DEV__) {
            logger.log('✅ Login exitoso - Credenciales guardadas');
          }
        } else {
          throw new Error('No se recibió un token válido del servidor.');
        }

        return data;
      } catch (error: any) {
        clearTimeout(timer);
        lastError = error;

        if (error.response?.status) {
          if (__DEV__) {
            logger.error('❌ Error del servidor:', error.response.status, error.message);
          }
          throw error;
        }

        if (__DEV__) {
          logger.warn(`⚠️ [Intento ${attempt}/${maxAttempts}] Red:`, error.name, error.message);
        }

        if (attempt >= maxAttempts) {
          const networkError: any = new Error(
            'Error de conexión. Por favor, verifica tu conexión a internet e intenta nuevamente.'
          );
          networkError.code = 'ERR_NETWORK';
          networkError.originalError = error;
          throw networkError;
        }
      }
    }

    throw lastError;
  },

  // Logout
  logout: async () => {
    // Log solo en desarrollo
    if (__DEV__) {
      logger.log('🚪 Cerrando sesión...');
    }

    try {
      await clearAuthTokenCache();
      await deleteItem('userData');

      if (__DEV__) {
        logger.log('✅ Sesión cerrada correctamente');
      }
    } catch (error) {
      // Log solo en desarrollo
      if (__DEV__) {
        logger.error('❌ Error cerrando sesión (detalles solo en desarrollo):', error);
      }
      throw error;
    }
  },

  // Verificar si está autenticado
  isAuthenticated: async () => {
    try {
      const token = await getItem('authToken');
      logger.log('🔑 isAuthenticated - Token encontrado:', !!token);
      // NUNCA loggear el token completo o preview - riesgo de seguridad
      return !!token;
    } catch (error) {
      logger.error('❌ Error verificando autenticación:', error);
      return false;
    }
  },

  // Obtener datos del usuario del storage
  getUserData: async () => {
    try {
      const userData = await getItem('userData');
      logger.log('👤 getUserData - Datos encontrados:', !!userData);

      if (userData) {
        const parsedData = JSON.parse(userData);
        logger.log('👤 Usuario:', parsedData.username, 'ID:', parsedData.id);
        return parsedData;
      }

      logger.log('👤 No hay datos de usuario en storage');
      return null;
    } catch (error) {
      logger.error('❌ Error obteniendo datos del usuario:', error);
      return null;
    }
  },

  // Obtener estado del proveedor
  obtenerEstadoProveedor: async (): Promise<EstadoProveedor> => {
    // Verificar autenticación antes de hacer la llamada
    const token = await getItem('authToken');
    if (!token) {
      logger.warn('⚠️ [AUTH API] No hay token, no se puede obtener estado del proveedor');
      throw new Error('No autenticado');
    }

    const api = await getAPI();
    const response = await api.get('/usuarios/estado-proveedor/');
    return response.data;
  },

  // Obtener datos completos del usuario (incluyendo foto de perfil)
  obtenerDatosUsuario: async () => {
    // Verificar autenticación antes de hacer la llamada
    const token = await getItem('authToken');
    if (!token) {
      logger.warn('⚠️ [AUTH API] No hay token, no se pueden obtener datos del usuario');
      throw new Error('No autenticado');
    }

    const api = await getAPI();
    const response = await api.get('/usuarios/profile/');
    return response.data;
  },

  // Inicializar proceso de onboarding - acepta string o objeto
  inicializarOnboarding: async (tipoProveedor: 'taller' | 'mecanico' | any) => {
    const api = await getAPI();
    // Si es un string, convertirlo al formato esperado por el backend
    const datos = typeof tipoProveedor === 'string'
      ? { tipo_proveedor: tipoProveedor }
      : tipoProveedor;
    const response = await api.post('/usuarios/inicializar-onboarding/', datos);
    return response.data;
  },

  // Cancelar proceso de onboarding
  cancelarOnboarding: async () => {
    const api = await getAPI();
    const response = await api.post('/usuarios/cancelar-onboarding/');
    return response.data;
  },

  /**
   * Verifica RUT o teléfono móvil duplicados durante onboarding (requiere sesión).
   */
  verificarDatosOnboarding: async (params: {
    tipo: 'rut' | 'telefono';
    valor: string;
    contexto: 'taller' | 'mecanico';
  }) => {
    const api = await getAPI();
    const q = new URLSearchParams({
      tipo: params.tipo,
      valor: params.valor,
      contexto: params.contexto,
    });
    return api.get(`/usuarios/verificar-datos-onboarding/?${q.toString()}`);
  },

  // Limpiar completamente el almacenamiento (para debugging)
  clearStorage: async () => {
    await deleteItem('authToken');
    await deleteItem('userData');
    try {
      const { clearEstadoProveedorCache } = await import('@/utils/auth/estadoProveedorCache');
      await clearEstadoProveedorCache();
    } catch {
      /* no crítico */
    }
    logger.log('✅ Storage limpiado completamente');
  },

};

// Servicios para talleres
export const tallerAPI = {
  // Crear taller
  crearTaller: async (datos: any) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/talleres/', datos);
    return response.data;
  },

  // Actualizar taller
  actualizarTaller: async (id: number, datos: any) => {
    const api = await getAPI();
    const response = await api.put(`/usuarios/talleres/${id}/`, datos);
    return response.data;
  },

  // Actualizar taller propio
  actualizarTallerPropio: async (datos: any) => {
    const api = await getAPI();
    const response = await api.patch('/usuarios/talleres/actualizar_propio/', datos);
    return response.data;
  },

  // Mantener compatibilidad con nombres antiguos
  actualizarPerfilExistente: async (datos: any) => {
    const api = await getAPI();
    const response = await api.patch('/usuarios/talleres/actualizar_propio/', datos);
    return response.data;
  },

  // Actualizar marcas del taller (con soporte multimarca)
  actualizarMarcas: async (marcasIds: number[], tipoCoberturasMarca?: 'especialista' | 'multimarca') => {
    const api = await getAPI();
    const response = await api.post('/usuarios/actualizar-marcas-taller/', {
      marcas: marcasIds,
      ...(tipoCoberturasMarca ? { tipo_cobertura_marca: tipoCoberturasMarca } : {}),
    });
    return response.data;
  },

  /** Misma lógica que mecánicos: guarda Point en taller + usuario.direccion (geocode o GPS). */
  actualizarUbicacionDomicilio: async (datos: {
    direccion?: string;
    latitud?: number;
    longitud?: number;
  }) => {
    const api = await getAPI();
    const response = await api.patch(
      '/usuarios/talleres/actualizar_ubicacion_domicilio/',
      datos
    );
    return response.data;
  },
};

// Servicios para mecánicos
export const mecanicoAPI = {
  // Crear mecánico
  crearMecanico: async (datos: any) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/mecanicos-domicilio/', datos);
    return response.data;
  },

  // Actualizar mecánico
  actualizarMecanico: async (id: number, datos: any) => {
    const api = await getAPI();
    const response = await api.put(`/usuarios/mecanicos-domicilio/${id}/`, datos);
    return response.data;
  },

  // Actualizar mecánico propio
  actualizarMecanicoPropio: async (datos: any) => {
    const api = await getAPI();
    const response = await api.patch('/usuarios/mecanicos-domicilio/actualizar_propio/', datos);
    return response.data;
  },

  /** Base para búsquedas "cerca" en app usuarios: geocodifica dirección o guarda lat/lng. */
  actualizarUbicacionDomicilio: async (datos: {
    direccion?: string;
    latitud?: number;
    longitud?: number;
  }) => {
    const api = await getAPI();
    const response = await api.patch(
      '/usuarios/mecanicos-domicilio/actualizar_ubicacion_domicilio/',
      datos
    );
    return response.data;
  },

  // Mantener compatibilidad con nombres antiguos
  actualizarPerfilExistente: async (datos: any) => {
    const api = await getAPI();
    const response = await api.patch('/usuarios/mecanicos-domicilio/actualizar_propio/', datos);
    return response.data;
  },

  // Actualizar marcas del mecánico (con soporte multimarca)
  actualizarMarcas: async (marcasIds: number[], tipoCoberturasMarca?: 'especialista' | 'multimarca') => {
    const api = await getAPI();
    const response = await api.post('/usuarios/actualizar-marcas-mecanico/', {
      marcas: marcasIds,
      ...(tipoCoberturasMarca ? { tipo_cobertura_marca: tipoCoberturasMarca } : {}),
    });
    return response.data;
  },
};

// Servicios para vehículos
export const vehiculoAPI = {
  // Obtener marcas de vehículos (todas las páginas; DRF pagina de 10 por defecto)
  obtenerMarcas: async (): Promise<MarcaVehiculo[]> => {
    const api = await getAPI();
    const baseURL = (api.defaults?.baseURL as string) || '';

    const marcas = await fetchAllPaginated<MarcaVehiculo>(
      (url) => api.get(url),
      '/vehiculos/marcas/?page_size=100',
      { baseURL },
    );

    return marcas.sort((a, b) =>
      (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }),
    );
  },
};

/** Normaliza nombre de archivo con extensión válida para el backend (jpg/png/pdf). */
function normalizarNombreArchivoDocumento(nombre: string, tipoMime: string, uri?: string): string {
  let nombreArchivo = (nombre || 'documento').trim();
  const uriLower = (uri || '').toLowerCase();
  const mime = (tipoMime || '').toLowerCase();

  if (uriLower.includes('.pdf') || mime.includes('pdf')) {
    if (!nombreArchivo.toLowerCase().endsWith('.pdf')) nombreArchivo += '.pdf';
  } else if (uriLower.includes('.png') || mime.includes('png')) {
    if (!nombreArchivo.toLowerCase().endsWith('.png')) nombreArchivo += '.png';
  } else if (
    uriLower.includes('.jpg') ||
    uriLower.includes('.jpeg') ||
    mime.includes('jpeg') ||
    mime.includes('jpg')
  ) {
    if (!/\.(jpe?g)$/i.test(nombreArchivo)) nombreArchivo += '.jpg';
  } else if (!nombreArchivo.includes('.')) {
    nombreArchivo += '.jpg';
  }
  return nombreArchivo;
}

/** Construye FormData de documento compatible con RN nativo y web. */
async function buildDocumentoFormData(
  archivo: { uri: string; type?: string; name?: string; fileName?: string },
  tipoDocumento: string,
): Promise<FormData> {
  if (!archivo?.uri) {
    throw new Error('El archivo no tiene URI válida. Intenta seleccionarlo de nuevo.');
  }

  let tipoArchivo = archivo.type || 'image/jpeg';
  const nombreArchivo = normalizarNombreArchivoDocumento(
    archivo.name || archivo.fileName || 'documento',
    tipoArchivo,
    archivo.uri,
  );

  if (archivo.uri.toLowerCase().includes('.pdf')) tipoArchivo = 'application/pdf';
  else if (archivo.uri.toLowerCase().includes('.png')) tipoArchivo = 'image/png';
  else if (!tipoArchivo || tipoArchivo === 'application/octet-stream') tipoArchivo = 'image/jpeg';

  const formData = new FormData();
  formData.append('tipo_documento', tipoDocumento);

  if (Platform.OS === 'web') {
    const res = await fetch(archivo.uri);
    const blob = await res.blob();
    formData.append('archivo', blob, nombreArchivo);
  } else {
    formData.append('archivo', {
      uri: archivo.uri,
      type: tipoArchivo,
      name: nombreArchivo,
    } as any);
  }

  return formData;
}

/** Sube documento vía fetch (evita interceptores de axios en multipart). */
const subirArchivoDirecto = async (formData: FormData, token: string) => {
  const baseURL = await getBaseURL();
  const uploadURL = `${baseURL}/usuarios/documentos-onboarding/`;

  if (__DEV__) {
    logger.log('📤 Subiendo archivo a:', uploadURL);
  }

  const response = await fetch(uploadURL, {
    method: 'POST',
    headers: {
      Authorization: `Token ${token}`,
    },
    body: formData,
  });

  let payload: Record<string, unknown> | null = null;
  const rawText = await response.text();
  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      payload = { raw: rawText };
    }
  }

  if (!response.ok) {
    const err = payload as { error?: string; details?: unknown } | null;
    const detalle =
      typeof err?.details === 'string'
        ? err.details
        : err?.details
          ? JSON.stringify(err.details)
          : err?.error || rawText || `HTTP ${response.status}`;
    const uploadError = new Error(
      err?.error ? `${err.error}${detalle ? `: ${detalle}` : ''}` : `Error al subir (${response.status}): ${detalle}`,
    ) as Error & { status?: number; details?: unknown };
    uploadError.status = response.status;
    uploadError.details = err?.details;
    throw uploadError;
  }

  if (__DEV__) {
    logger.log('✅ Archivo subido exitosamente (fetch):', payload);
  }
  return payload;
};

// Servicios para documentos de onboarding
export const documentosAPI = {
  // Obtener tipos de documentos disponibles
  obtenerTiposDocumento: async (): Promise<any> => {
    const api = await getAPI();
    const response = await api.get('/usuarios/documentos-onboarding/tipos_documento/');
    return response.data;
  },

  // Subir documento (multipart → Cloudflare R2 vía backend; queda pendiente de aprobación staff)
  subirDocumento: async (archivo: any, tipoDocumento: string) => {
    try {
      const token = await getItem('authToken');
      if (!token) {
        throw new Error('No hay token de autenticación. Inicia sesión de nuevo.');
      }

      if (__DEV__) {
        logger.log('📤 Subiendo documento:', tipoDocumento, Platform.OS);
      }

      const formData = await buildDocumentoFormData(archivo, tipoDocumento);
      return await subirArchivoDirecto(formData, token);
    } catch (error: any) {
      logger.error('❌ Error subiendo documento:', error);
      if (error.message === 'Network Error') {
        throw new Error(
          `Error de conexión al subir ${tipoDocumento}. Verifica tu internet y que el servidor esté disponible.`,
        );
      }
      throw error;
    }
  },

  // Obtener mis documentos
  obtenerMisDocumentos: async (): Promise<DocumentoOnboarding[]> => {
    const api = await getAPI();
    const response = await api.get('/usuarios/documentos-onboarding/mis_documentos/');
    return response.data;
  },

  // Eliminar documento
  eliminarDocumento: async (id: number) => {
    const api = await getAPI();
    const response = await api.delete(`/usuarios/documentos-onboarding/${id}/`);
    return response.data;
  },
};

// Servicios para especialidades
export const especialidadesAPI = {
  // Obtener categorías de servicios
  obtenerCategorias: async (): Promise<CategoriaServicio[]> => {
    try {
      const api = await getAPI();
      logger.log('📋 Obteniendo categorías de servicios...');
      // Usar el endpoint de categorías principales que sabemos que funciona
      const response = await api.get('/servicios/categorias/principales/');
      logger.log('✅ Categorías obtenidas:', response.data?.length || (response.data?.results?.length || 0));
      const data = response.data;
      return Array.isArray(data) ? data : (data?.results || []);
    } catch (error) {
      logger.error('❌ Error obteniendo categorías:', error);
      // Retornar categorías de ejemplo en caso de error
      return [
        { id: 1, nombre: 'Mecánica General', descripcion: 'Servicios básicos de mecánica automotriz' },
        { id: 2, nombre: 'Electricidad Automotriz', descripcion: 'Sistemas eléctricos del vehículo' },
        { id: 3, nombre: 'Frenos', descripcion: 'Mantenimiento y reparación de sistemas de frenos' },
        { id: 4, nombre: 'Suspensión', descripcion: 'Reparación de sistemas de suspensión' },
        { id: 5, nombre: 'Motor', descripcion: 'Reparación y mantenimiento de motores' },
        { id: 6, nombre: 'Transmisión', descripcion: 'Caja de cambios y transmisión' },
        { id: 7, nombre: 'Aire Acondicionado', descripcion: 'Sistema de climatización' },
        { id: 8, nombre: 'Diagnóstico por Computadora', descripcion: 'Diagnóstico con scanner automotriz' },
      ];
    }
  },

  // Actualizar especialidades del proveedor
  actualizarEspecialidades: async (especialidadesIds: number[]) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/actualizar-especialidades/', {
      especialidades: especialidadesIds
    });
    return response.data;
  },
};

// Servicios adicionales para proveedores verificados  
export const proveedorVerificadoAPI = {
  // Obtener datos completos del proveedor (MEJORADO para ser más robusto)
  obtenerDatosCompletos: async () => {
    try {
      logger.log('📊 Obteniendo datos completos del proveedor...');

      // Validación inicial
      const api = await getAPI();
      if (!api) {
        throw new Error('No se pudo obtener la instancia de la API');
      }

      // Intentar obtener estado del proveedor que incluye más información
      const estadoResponse = await api.get('/usuarios/estado-proveedor/');

      if (!estadoResponse || !estadoResponse.data) {
        throw new Error('Respuesta inválida del servidor');
      }

      const estadoData = estadoResponse.data;
      logger.log('✅ Estado del proveedor obtenido:', estadoData);

      // Validar que el estado del proveedor tenga la información mínima necesaria
      if (!estadoData.tipo_proveedor) {
        logger.warn('⚠️ Estado del proveedor sin tipo_proveedor definido');
        return { data: estadoData, tipo: 'unknown' };
      }

      if (estadoData.tipo_proveedor === 'taller') {
        // Para talleres, obtener datos adicionales del ViewSet
        try {
          logger.log('🏗️ Obteniendo datos adicionales del taller...');
          const talleresResponse = await api.get('/usuarios/talleres/');

          if (!talleresResponse || !talleresResponse.data) {
            logger.warn('⚠️ Respuesta inválida de talleres');
            return { data: estadoData, tipo: 'taller' };
          }

          const talleres = Array.isArray(talleresResponse.data) ? talleresResponse.data : talleresResponse.data.results || [];
          logger.log('🏗️ Talleres obtenidos:', talleres.length);

          // Buscar el taller del usuario actual con múltiples criterios
          let miTaller = null;

          // Criterio 1: Por usuario ID
          if (estadoData.id && typeof estadoData.id === 'number') {
            miTaller = talleres.find((t: any) => t.usuario?.id === estadoData.id);
            if (miTaller) {
              logger.log('✅ Taller encontrado por usuario ID:', miTaller.nombre);
            }
          }

          // Criterio 2: Por nombre exacto
          if (!miTaller && estadoData.nombre && typeof estadoData.nombre === 'string') {
            miTaller = talleres.find((t: any) => t.nombre === estadoData.nombre);
            if (miTaller) {
              logger.log('✅ Taller encontrado por nombre exacto:', miTaller.nombre);
            }
          }

          // Criterio 3: Por username si existe
          if (!miTaller && estadoData.usuario?.username && typeof estadoData.usuario.username === 'string') {
            miTaller = talleres.find((t: any) => t.usuario?.username === estadoData.usuario.username);
            if (miTaller) {
              logger.log('✅ Taller encontrado por username:', miTaller.nombre);
            }
          }

          // Criterio 4: Si solo hay un taller, asumir que es el correcto
          if (!miTaller && talleres.length === 1) {
            miTaller = talleres[0];
            logger.log('✅ Taller encontrado (único taller disponible):', miTaller.nombre);
          }

          if (miTaller) {
            logger.log('🔧 Especialidades del taller:', miTaller.especialidades?.length || 0);
            logger.log('🚗 Marcas atendidas del taller:', miTaller.marcas_atendidas?.length || 0);

            return {
              data: {
                ...estadoData,
                especialidades: Array.isArray(miTaller.especialidades) ? miTaller.especialidades : [],
                marcas_atendidas: Array.isArray(miTaller.marcas_atendidas) ? miTaller.marcas_atendidas : [],
                // Incluir nombres también para facilitar el manejo en el frontend
                especialidades_nombres: Array.isArray(miTaller.especialidades_nombres) ? miTaller.especialidades_nombres : [],
                marcas_atendidas_nombres: Array.isArray(miTaller.marcas_atendidas_nombres) ? miTaller.marcas_atendidas_nombres : [],
              },
              tipo: 'taller'
            };
          } else {
            logger.warn('⚠️ No se encontró el taller específico del usuario');
            return { data: estadoData, tipo: 'taller' };
          }
        } catch (tallerError) {
          logger.warn('❌ Error obteniendo datos adicionales del taller:', tallerError);
          return { data: estadoData, tipo: 'taller' };
        }
      } else if (estadoData.tipo_proveedor === 'mecanico') {
        // Para mecánicos, obtener datos adicionales del ViewSet
        try {
          logger.log('🔧 Obteniendo datos adicionales del mecánico...');
          const mecanicosResponse = await api.get('/usuarios/mecanicos-domicilio/');

          if (!mecanicosResponse || !mecanicosResponse.data) {
            logger.warn('⚠️ Respuesta inválida de mecánicos');
            return { data: estadoData, tipo: 'mecanico' };
          }

          const mecanicos = Array.isArray(mecanicosResponse.data) ? mecanicosResponse.data : mecanicosResponse.data.results || [];
          logger.log('🔧 Mecánicos obtenidos:', mecanicos.length);

          // Buscar el mecánico del usuario actual con múltiples criterios
          let miMecanico = null;

          // Criterio 1: Por usuario ID
          if (estadoData.id && typeof estadoData.id === 'number') {
            miMecanico = mecanicos.find((m: any) => m.usuario?.id === estadoData.id);
            if (miMecanico) {
              logger.log('✅ Mecánico encontrado por usuario ID:', miMecanico.nombre);
            }
          }

          // Criterio 2: Por nombre exacto
          if (!miMecanico && estadoData.nombre && typeof estadoData.nombre === 'string') {
            miMecanico = mecanicos.find((m: any) => m.nombre === estadoData.nombre);
            if (miMecanico) {
              logger.log('✅ Mecánico encontrado por nombre exacto:', miMecanico.nombre);
            }
          }

          // Criterio 3: Por username si existe
          if (!miMecanico && estadoData.usuario?.username && typeof estadoData.usuario.username === 'string') {
            miMecanico = mecanicos.find((m: any) => m.usuario?.username === estadoData.usuario.username);
            if (miMecanico) {
              logger.log('✅ Mecánico encontrado por username:', miMecanico.nombre);
            }
          }

          // Criterio 4: Si solo hay un mecánico, asumir que es el correcto
          if (!miMecanico && mecanicos.length === 1) {
            miMecanico = mecanicos[0];
            logger.log('✅ Mecánico encontrado (único mecánico disponible):', miMecanico.nombre);
          }

          if (miMecanico) {
            logger.log('🔧 Especialidades del mecánico:', miMecanico.especialidades?.length || 0);
            logger.log('🚗 Marcas atendidas del mecánico:', miMecanico.marcas_atendidas?.length || 0);

            return {
              data: {
                ...estadoData,
                especialidades: Array.isArray(miMecanico.especialidades) ? miMecanico.especialidades : [],
                marcas_atendidas: Array.isArray(miMecanico.marcas_atendidas) ? miMecanico.marcas_atendidas : [],
                // Incluir nombres también para facilitar el manejo en el frontend
                especialidades_nombres: Array.isArray(miMecanico.especialidades_nombres) ? miMecanico.especialidades_nombres : [],
                marcas_atendidas_nombres: Array.isArray(miMecanico.marcas_atendidas_nombres) ? miMecanico.marcas_atendidas_nombres : [],
              },
              tipo: 'mecanico'
            };
          } else {
            logger.warn('⚠️ No se encontró el mecánico específico del usuario');
            return { data: estadoData, tipo: 'mecanico' };
          }
        } catch (mecanicoError) {
          logger.warn('❌ Error obteniendo datos adicionales del mecánico:', mecanicoError);
          return { data: estadoData, tipo: 'mecanico' };
        }
      }

      // Si no es taller ni mecánico, retornar solo el estado
      logger.log('ℹ️ Proveedor no es taller ni mecánico, retornando solo estado');
      return { data: estadoData, tipo: 'unknown' };

    } catch (error) {
      logger.error('❌ Error obteniendo datos del proveedor:', error);

      // Retornar estructura por defecto en caso de error crítico
      return {
        data: {
          nombre: 'Proveedor',
          tipo_proveedor: 'unknown',
          especialidades: [],
          marcas_atendidas: [],
          especialidades_nombres: [],
          marcas_atendidas_nombres: [],
        },
        tipo: 'unknown'
      };
    }
  },

  // Actualizar marcas según el tipo de proveedor (con soporte multimarca)
  actualizarMarcas: async (marcasIds: number[], tipoProveedor: string, tipoCoberturasMarca?: 'especialista' | 'multimarca') => {
    const api = await getAPI();
    const payload = {
      marcas: marcasIds,
      ...(tipoCoberturasMarca ? { tipo_cobertura_marca: tipoCoberturasMarca } : {}),
    };
    if (tipoProveedor === 'taller') {
      const response = await api.post('/usuarios/actualizar-marcas-taller/', payload);
      return response.data;
    } else {
      const response = await api.post('/usuarios/actualizar-marcas-mecanico/', payload);
      return response.data;
    }
  },
};

// Servicios para onboarding
export const onboardingAPI = {
  // Inicializar onboarding
  inicializar: async (datos: any) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/inicializar-onboarding/', datos);
    return response.data;
  },

  // Mantener compatibilidad con nombres antiguos - acepta tipo como string o objeto
  inicializarOnboarding: async (tipoProveedor: 'taller' | 'mecanico' | any) => {
    const api = await getAPI();
    // Si es un string, convertirlo al formato esperado por el backend
    const datos = typeof tipoProveedor === 'string'
      ? { tipo_proveedor: tipoProveedor }
      : tipoProveedor;
    const response = await api.post('/usuarios/inicializar-onboarding/', datos);
    return response.data;
  },

  // Completar onboarding con archivos
  completarConArchivos: async (archivos: any[]) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/completar-onboarding/');
    return response.data;
  },

  // Completar onboarding (versión simplificada)
  completar: async () => {
    const api = await getAPI();
    const response = await api.post('/usuarios/completar-onboarding/');
    return response.data;
  },

  // Mantener compatibilidad con nombres antiguos
  completarOnboarding: async (tipoProveedor?: 'taller' | 'mecanico') => {
    const api = await getAPI();
    const body = tipoProveedor ? { tipo_proveedor: tipoProveedor } : {};
    const response = await api.post('/usuarios/completar-onboarding/', body);
    return response.data;
  },

  /** Habilita subida de documentos cuando el onboarding básico ya está completo pero faltan archivos. */
  completarOnboardingDocumentos: async (): Promise<{
    puede_subir_documentos: boolean;
    mensaje_verificacion?: string;
    documentos_count?: number;
  }> => {
    const api = await getAPI();
    const response = await api.post('/usuarios/completar-onboarding-documentos/');
    return response.data;
  },
};

// Nuevos tipos para funcionalidades adicionales
export interface HorarioProveedor {
  id?: number;
  dia_semana: number;
  dia_nombre?: string;
  activo: boolean;
  hora_inicio: string;
  hora_fin: string;
  duracion_slot: number;
  tiempo_descanso: number;
  proveedor_nombre?: string;
  tipo_proveedor?: string;
  miembro_taller?: number | null;
}

export interface EstadoHorariosProveedor {
  agenda_configurada: boolean;
  tiene_horario_general: boolean;
  mecanicos_con_horario: number;
  mecanicos_con_horario_ids: number[];
  necesita_configurar: boolean;
}

export interface ConfiguracionSemanal {
  hora_inicio_global: string;
  hora_fin_global: string;
  duracion_slot_global: number;
  tiempo_descanso_global: number;
  dias_habilitados: number[];
  configuracion_por_dia?: { [key: string]: any };
  eliminar_existente?: boolean;
}

export interface ModeloVehiculo {
  id: number;
  nombre: string;
  marca: number;
}

export interface ActualizarPerfilRequest {
  nombre?: string;
  telefono?: string;
  descripcion?: string;
  politicas_cotizacion?: string;
  dias_validez_cotizacion?: number;
  direccion?: string;
  rut?: string;
  dni?: string;
  experiencia_anos?: number;
}

// Servicios para horarios de proveedor
export const horariosAPI = {
  obtenerMisHorarios: async (miembroTallerId?: number | null): Promise<HorarioProveedor[]> => {
    const api = await getAPI();
    const query = miembroTallerId ? `?miembro_taller=${miembroTallerId}` : '';
    const response = await api.get(`/usuarios/horarios-proveedor/mis_horarios/${query}`);
    return response.data;
  },

  obtenerEstadoConfiguracion: async (): Promise<EstadoHorariosProveedor> => {
    const api = await getAPI();
    const response = await api.get('/usuarios/horarios-proveedor/estado_configuracion/');
    return response.data;
  },

  configurarSemanaCompleta: async (configuracion: ConfiguracionSemanal, miembroTallerId?: number | null) => {
    const api = await getAPI();
    // Función helper para convertir hora a formato HH:MM (eliminar segundos)
    const formatearHora = (hora: string): string => {
      if (!hora) return hora;
      // Si viene con segundos (HH:MM:SS), extraer solo HH:MM
      if (hora.includes(':') && hora.split(':').length === 3) {
        return hora.substring(0, 5); // Tomar solo los primeros 5 caracteres HH:MM
      }
      return hora;
    };

    // Convertir el formato de datos al que espera el backend
    const payload: any = {
      hora_inicio_global: formatearHora(configuracion.hora_inicio_global),
      hora_fin_global: formatearHora(configuracion.hora_fin_global),
      duracion_slot_global: configuracion.duracion_slot_global,
      tiempo_descanso_global: configuracion.tiempo_descanso_global,
      dias_habilitados: configuracion.dias_habilitados,
      eliminar_existente: configuracion.eliminar_existente || true,
    };

    if (miembroTallerId) {
      payload.miembro_taller = miembroTallerId;
    }

    // Agregar configuración por día si existe (con formato de hora corregido)
    if (configuracion.configuracion_por_dia) {
      payload.configuracion_por_dia = {};
      Object.keys(configuracion.configuracion_por_dia).forEach(dia => {
        const config = configuracion.configuracion_por_dia![dia];
        payload.configuracion_por_dia[dia] = {
          ...config,
          hora_inicio: formatearHora(config.hora_inicio),
          hora_fin: formatearHora(config.hora_fin),
        };
      });
    }

    logger.log('📤 Enviando configuración de horarios (formato corregido):', payload);

    // URL CORREGIDA: debe ser 'configurar_semana_completa' no 'configurar-semana'
    const response = await api.post('/usuarios/horarios-proveedor/configurar_semana_completa/', payload);
    return response.data;
  },

  configuracionRapida: async (preset: string) => {
    const api = await getAPI();
    const response = await api.post('/usuarios/horarios-proveedor/configuracion_rapida/', {
      preset: preset
    });
    return response.data;
  },

  obtenerPresets: async () => {
    const api = await getAPI();
    const response = await api.get('/usuarios/horarios-proveedor/presets/');
    return response.data;
  },
};

// Servicios de foto de perfil y documentos (CORREGIDOS)
export const perfilAPI = {
  // Actualizar foto de perfil (CORREGIDO PARA REACT NATIVE - usando fetch nativo)
  actualizarFotoPerfil: async (archivo: any) => {
    try {
      // Log solo en desarrollo
      if (__DEV__) {
        logger.log('📷 Iniciando subida de foto de perfil...');
        logger.log('📋 Datos del archivo:', {
          uri: archivo.uri,
          type: archivo.type,
          name: archivo.name,
          size: archivo.fileSize
        });
      }

      // Obtener token y baseURL
      const token = await getItem('authToken');
      if (!token) {
        throw new Error('No hay token de autenticación disponible. Por favor, inicia sesión nuevamente.');
      }

      const baseURL = await getBaseURL();

      // Validar que la baseURL sea válida
      if (!baseURL || typeof baseURL !== 'string') {
        throw new Error('Error de configuración del servidor. Por favor, reinicia la aplicación.');
      }

      // Construir URL completa del endpoint
      const uploadURL = `${baseURL}/usuarios/actualizar-foto-perfil/`;

      // Validar que la URI sea válida
      if (!archivo.uri || typeof archivo.uri !== 'string') {
        throw new Error('La imagen seleccionada no tiene una URI válida. Por favor, intenta seleccionar otra imagen.');
      }

      // expo-image-picker ya proporciona URIs correctamente formateadas
      // No necesitamos modificar la URI - dejarla como viene de ImagePicker
      const imageUri = archivo.uri;

      // Validar y normalizar el tipo de archivo
      // expo-image-picker proporciona mimeType, pero puede venir como type en algunos casos
      const rawType = archivo.type || archivo.mimeType || 'image/jpeg';
      let fileType = rawType.toLowerCase().trim();

      // Normalizar 'image/jpg' a 'image/jpeg' para consistencia
      if (fileType === 'image/jpg') {
        fileType = 'image/jpeg';
      }

      // Validar que el tipo de archivo sea una imagen
      const validImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!validImageTypes.includes(fileType)) {
        throw new Error('El archivo seleccionado no es una imagen válida. Por favor, selecciona una imagen en formato JPG, PNG o WebP.');
      }

      // Validar tamaño del archivo (máximo 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB en bytes
      if (archivo.fileSize && archivo.fileSize > maxSize) {
        throw new Error('La imagen es demasiado grande. Por favor, selecciona una imagen de menos de 10MB.');
      }

      // Crear FormData.
      // Importante: en Web se debe enviar un Blob/File. En RN se envía {uri,type,name}.
      const formData = new FormData();

      // Asegurar que el nombre del archivo tenga una extensión válida
      let fileName = archivo.name || `foto_perfil_${Date.now()}.jpg`;
      if (!fileName.includes('.')) {
        // Si no tiene extensión, agregarla según el tipo
        const extension = fileType.includes('png') ? '.png' :
          fileType.includes('webp') ? '.webp' : '.jpg';
        fileName = `${fileName}${extension}`;
      }

      if (Platform.OS === 'web') {
        // En web, archivo.uri suele ser un blob: URL o data: URL. Convertir a Blob para multipart real.
        const res = await fetch(imageUri);
        const blob = await res.blob();
        formData.append('foto_perfil', blob, fileName);
      } else {
        formData.append('foto_perfil', {
          uri: imageUri,
          type: fileType, // Ya validado arriba
          name: fileName,
        } as any);
      }

      // Log solo en desarrollo
      if (__DEV__) {
        logger.log('📤 FormData creado, enviando petición a:', uploadURL);
        logger.log('📋 Headers:', {
          'Authorization': `Token ${token.substring(0, 10)}...`,
          'Content-Type': 'multipart/form-data (automático)'
        });
      }

      // Usar fetch nativo en lugar de axios para mejor compatibilidad con FormData
      // Esto evita problemas de red en React Native y funciona mejor con archivos
      // Crear un AbortController para manejar timeout manualmente
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 segundos de timeout

      let response: Response;
      try {
        response = await fetch(uploadURL, {
          method: 'POST',
          headers: {
            'Authorization': `Token ${token}`,
            // CRÍTICO: NO incluir Content-Type - fetch lo maneja automáticamente para FormData
            // Incluirlo manualmente causa errores de red en React Native
          },
          body: formData,
          signal: controller.signal, // Para poder cancelar la petición si hay timeout
        });

        // Limpiar el timeout si la petición se completa antes del timeout
        clearTimeout(timeoutId);
      } catch (fetchError: any) {
        // Limpiar el timeout en caso de error
        clearTimeout(timeoutId);

        // Si fue abortado por timeout
        if (fetchError.name === 'AbortError' || controller.signal.aborted) {
          throw new Error('La subida de la foto está tardando demasiado. Por favor, verifica tu conexión a internet e intenta nuevamente.');
        }

        // Manejar errores de red específicamente
        if (fetchError.message?.includes('fetch') || fetchError.message?.includes('network') ||
          fetchError.message?.includes('Network') || fetchError.code === 'NETWORK_ERROR') {
          throw new Error('Error de conexión. Por favor, verifica tu conexión a internet e intenta nuevamente.');
        }

        // Relanzar otros errores con mensaje más descriptivo
        throw new Error(`Error de red al subir la foto: ${fetchError.message || 'Error desconocido'}`);
      }

      // Verificar si la respuesta es exitosa
      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (parseError) {
          errorData = { error: `HTTP error! status: ${response.status}` };
        }

        // Log solo en desarrollo
        if (__DEV__) {
          logger.error('❌ Error en respuesta HTTP:', {
            status: response.status,
            statusText: response.statusText,
            errorData
          });
        }

        // Proporcionar mensaje de error más específico según el status
        if (response.status === 400) {
          const errorMsg = errorData?.error || errorData?.detail || errorData?.non_field_errors?.[0] || 'Archivo no válido';
          throw new Error(`Error en el archivo: ${errorMsg}`);
        } else if (response.status === 401) {
          throw new Error('No autorizado. Por favor, inicia sesión nuevamente.');
        } else if (response.status === 413) {
          throw new Error('El archivo es demasiado grande. Tamaño máximo: 10MB');
        } else if (response.status >= 500) {
          throw new Error('Error del servidor. Por favor, intenta más tarde.');
        } else {
          const errorMsg = errorData?.error || errorData?.detail || errorData?.message || `Error HTTP ${response.status}`;
          throw new Error(`Error al subir la foto: ${errorMsg}`);
        }
      }

      // Parsear respuesta JSON exitosa
      const data = await response.json();
      // Log solo en desarrollo
      if (__DEV__) {
        logger.log('✅ Foto de perfil actualizada exitosamente:', data);
      }
      return data;
    } catch (error: any) {
      // Log detallado solo en desarrollo para debugging
      if (__DEV__) {
        logger.error('❌ Error subiendo foto de perfil (detalles solo en desarrollo):', {
          message: error.message,
          code: error.code,
          name: error.name,
          stack: error.stack?.substring(0, 500) // Limitar stack trace
        });
      }

      // Si el error ya tiene un mensaje específico y amigable (de las validaciones anteriores o de la respuesta HTTP)
      // usarlo directamente sin modificarlo
      if (error.message &&
        (error.message.includes('La imagen') ||
          error.message.includes('El archivo') ||
          error.message.includes('No autorizado') ||
          error.message.includes('Error del servidor') ||
          error.message.includes('Error en el archivo') ||
          error.message.includes('Error de conexión') ||
          error.message.includes('La subida') ||
          error.message.includes('No hay token'))) {
        throw error; // Ya tiene un mensaje amigable, solo relanzarlo
      }

      // Manejar errores de red específicamente (capturar todos los casos posibles)
      if (error.message?.includes('network') ||
        error.message?.includes('Network') ||
        error.message?.includes('fetch failed') ||
        error.message?.includes('Failed to fetch') ||
        error.code === 'NETWORK_ERROR' ||
        error.code === 'ECONNREFUSED' ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ENOTFOUND' ||
        error.name === 'NetworkError' ||
        error.name === 'TypeError') {
        throw new Error('Error de conexión. Por favor, verifica tu conexión a internet e intenta nuevamente.');
      }

      // Si el error tiene un mensaje genérico pero no específico, mejorarlo
      if (error.message) {
        // Si el mensaje contiene información técnica, proporcionar mensaje amigable
        if (error.message.includes('network error') ||
          error.message.includes('Network request failed') ||
          error.message.includes('TypeError: Network request failed')) {
          throw new Error('Error de conexión. Por favor, verifica tu conexión a internet e intenta nuevamente.');
        }

        // Si es un error con código HTTP, ya fue manejado arriba
        // Para otros errores, proporcionar mensaje genérico pero útil
        throw new Error(`Error al subir la foto: ${error.message}`);
      }

      // Mensaje genérico como último recurso
      throw new Error('Error al subir la foto. Por favor, verifica tu conexión a internet e intenta nuevamente.');
    }
  },

  // Actualizar documento existente (CORREGIDO PARA REACT NATIVE)
  actualizarDocumento: async (documentoId: number, archivo: any) => {
    try {
      logger.log('📄 Iniciando actualización de documento...');
      logger.log('📋 Datos del archivo:', {
        uri: archivo.uri,
        type: archivo.type,
        name: archivo.name,
        size: archivo.fileSize
      });

      const formData = new FormData();
      formData.append('archivo', {
        uri: archivo.uri,
        type: archivo.type,
        name: archivo.name
      } as any);

      logger.log('📤 FormData creado, enviando petición...');

      // CORREGIDO: NO incluir Content-Type manual - React Native lo maneja automáticamente
      const api = await getAPI();
      const response = await api.patch(`/usuarios/documentos-onboarding/${documentoId}/`, formData, {
        timeout: 60000, // 60 segundos para subida de archivos
        // React Native configura el Content-Type automáticamente
      });

      logger.log('✅ Documento actualizado exitosamente:', response.data);
      return response.data;
    } catch (error: any) {
      logger.error('❌ Error actualizando documento:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      throw error;
    }
  },

  // Actualizar datos del proveedor (CORREGIDO para usar endpoints correctos)
  actualizarDatosProveedor: async (datos: any) => {
    try {
      const api = await getAPI();

      // Primero obtener el estado del proveedor para saber el tipo
      const estadoResponse = await api.get('/usuarios/estado-proveedor/');
      const estadoData = estadoResponse.data;

      logger.log('📊 Actualizando datos del proveedor:', estadoData.tipo_proveedor);

      let response;

      if (estadoData.tipo_proveedor === 'taller') {
        // Para talleres usar el endpoint específico
        response = await api.patch('/usuarios/talleres/actualizar_propio/', datos);
      } else if (estadoData.tipo_proveedor === 'mecanico') {
        // Para mecánicos usar el endpoint específico
        response = await api.patch('/usuarios/mecanicos-domicilio/actualizar_propio/', datos);
      } else {
        throw new Error(`Tipo de proveedor no soportado: ${estadoData.tipo_proveedor}`);
      }

      logger.log('✅ Datos del proveedor actualizados:', response.data);
      return response.data;
    } catch (error) {
      logger.error('❌ Error actualizando datos del proveedor:', error);
      throw error;
    }
  },
};

// Servicios para modelos de vehículos
export const modelosAPI = {
  // Obtener modelos por marca
  obtenerModelosPorMarca: async (marcaId: number) => {
    const api = await getAPI();
    const response = await api.get(`/vehiculos/modelos/?marca=${marcaId}`);
    const data = response.data;
    return Array.isArray(data) ? data : (data?.results || []);
  },

  // Obtener todos los modelos
  obtenerTodosLosModelos: async () => {
    const api = await getAPI();
    const response = await api.get('/vehiculos/modelos/');
    const data = response.data;
    return Array.isArray(data) ? data : (data?.results || []);
  },
};

// Función helper para realizar peticiones HTTP.
// `config` se reenvía a axios (params, signal, headers, etc.). Sin esto,
// llamadas como api.get(url, { params }) perdían querystring y AbortSignal.
const makeRequest = async (method: string, url: string, data?: any, config?: any) => {
  const api = await getAPI();
  switch (method.toLowerCase()) {
  case 'get':
    return await api.get(url, config);
  case 'post':
    return await api.post(url, data, config);
  case 'put':
    return await api.put(url, data, config);
  case 'patch':
    return await api.patch(url, data, config);
  case 'delete':
    return await api.delete(url, config);
  default:
    throw new Error(`Método HTTP no soportado: ${method}`);
  }
};

// Función para realizar peticiones GET
const get = async (url: string, config?: any) => {
  return await makeRequest('get', url, undefined, config);
};

// Función para realizar peticiones POST
const post = async (url: string, data?: any, config?: any) => {
  return await makeRequest('post', url, data, config);
};

// Función para realizar peticiones PUT
const put = async (url: string, data?: any, config?: any) => {
  return await makeRequest('put', url, data, config);
};

// Función para realizar peticiones PATCH
const patch = async (url: string, data?: any, config?: any) => {
  return await makeRequest('patch', url, data, config);
};

// Función para realizar peticiones DELETE
const del = async (url: string, config?: any) => {
  return await makeRequest('delete', url, undefined, config);
};

// Crear un objeto API con las funciones necesarias para mantener compatibilidad
const api = {
  get,
  post,
  put,
  patch,
  delete: del
};

// ========================================
// API de Servicios para Proveedores
// ========================================

export const serviciosAPI = {
  // Mis servicios
  obtenerMisServicios: () => get('/servicios/proveedor/mis-servicios/'),
  obtenerEstadisticas: () => get('/servicios/proveedor/mis-servicios/resumen_estadisticas/'),
  crearServicio: (datos: any) => post('/servicios/proveedor/mis-servicios/', datos),
  actualizarServicio: (id: number, datos: any) => patch(`/servicios/proveedor/mis-servicios/${id}/`, datos),
  cambiarDisponibilidad: (id: number, disponible: boolean) =>
    post(`/servicios/proveedor/mis-servicios/${id}/cambiar_disponibilidad/`, { disponible }),
  eliminarServicio: (id: number) => del(`/servicios/proveedor/mis-servicios/${id}/`),
  calcularPreview: (costoManoObra: number, costoRepuestos: number = 0) => {
    const p = new URLSearchParams();
    p.append('costo_mano_obra', String(costoManoObra));
    p.append('costo_repuestos', String(costoRepuestos));
    return get(`/servicios/proveedor/mis-servicios/calcular_preview/?${p.toString()}`);
  },

  // Catálogos específicos para proveedores
  obtenerMisMarcas: () => get('/servicios/proveedor/mis-servicios/mis_marcas/'),
  obtenerServiciosPorMarca: (marcaId: number) =>
    get(`/servicios/proveedor/mis-servicios/servicios_por_marca/?marca_id=${marcaId}`),

  obtenerServiciosComunesPorMarcas: (marcaIds: number[]) =>
    get(
      `/servicios/proveedor/mis-servicios/servicios_comunes_por_marcas/?marca_ids=${marcaIds.join(',')}`
    ),

  /** Catálogo por marca (sin especialidades del proveedor); útil en onboarding */
  obtenerCatalogoServiciosPorMarca: (marcaId: number) =>
    get(`/servicios/servicios/catalogo_por_marca/?marca_id=${marcaId}`),

  crearCatalogoInicial: (servicios: { servicio_id: number; marca_id: number }[]) =>
    post('/servicios/proveedor/mis-servicios/crear_catalogo_inicial/', { servicios }),

  // Catálogos generales (mantener para compatibilidad)
  obtenerMarcas: () => get('/vehiculos/marcas/'),
  obtenerServicios: (marcaId?: number) => {
    const params = marcaId ? `?marca=${marcaId}` : '';
    return get(`/servicios/servicios/${params}`);
  },
  obtenerRepuestosPorServicio: (servicioId: number) =>
    get(`/servicios/repuestos/por_servicio/?servicio=${servicioId}`),
  obtenerRepuestos: (categoria?: string, busqueda?: string) => {
    let url = '/servicios/repuestos/';
    const params = new URLSearchParams();
    if (categoria) params.append('categoria', categoria);
    if (busqueda) params.append('search', busqueda);
    if (params.toString()) url += `?${params.toString()}`;
    return get(url);
  },
  obtenerRepuestosPorCategoria: (categoria: string) =>
    get(`/servicios/repuestos/por_categoria/?categoria=${categoria}`),
};

// ========================================
// API de Fotos de Servicios
// ========================================

type ArchivoImagenInput = {
  uri: string;
  type?: string;
  name?: string;
};

/** Añade imagen a FormData: Blob en web, {uri,type,name} en nativo. */
async function appendImagenFormData(
  formData: FormData,
  fieldName: string,
  archivo: ArchivoImagenInput,
): Promise<void> {
  if (!archivo?.uri) {
    throw new Error('La imagen no tiene URI válida');
  }

  const type = archivo.type || 'image/jpeg';
  let name = archivo.name || `foto_servicio_${Date.now()}.jpg`;
  if (!name.includes('.')) {
    name = `${name}.jpg`;
  }

  if (Platform.OS === 'web') {
    const res = await fetch(archivo.uri);
    if (!res.ok) {
      throw new Error('No se pudo leer la imagen seleccionada');
    }
    const blob = await res.blob();
    formData.append(fieldName, blob, name);
    return;
  }

  formData.append(
    fieldName,
    {
      uri: archivo.uri,
      type,
      name,
    } as any,
  );
}

export const fotosServiciosAPI = {
  // Subir una foto de servicio (usando fetch nativo para mejor compatibilidad)
  subirFoto: async (ofertaId: number, archivo: ArchivoImagenInput, descripcion?: string) => {
    try {
      logger.log('📸 Subiendo foto de servicio para oferta:', ofertaId);

      // Obtener token y baseURL
      const token = await getItem('authToken');
      if (!token) {
        throw new Error('No hay token de autenticación disponible');
      }

      const baseURL = await getBaseURL();
      const uploadURL = `${baseURL}/servicios/fotos-servicios/`;

      const formData = new FormData();
      formData.append('oferta_servicio', ofertaId.toString());
      await appendImagenFormData(formData, 'imagen', archivo);

      if (descripcion) {
        formData.append('descripcion', descripcion);
      }

      logger.log('📤 Enviando FormData a:', uploadURL);

      // Usar fetch nativo en lugar de axios para mejor compatibilidad con FormData
      const response = await fetch(uploadURL, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          // NO incluir Content-Type - fetch lo maneja automáticamente para FormData
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.error || 'Error al subir foto'}`);
      }

      const data = await response.json();
      logger.log('✅ Foto de servicio subida exitosamente:', data);
      return data;
    } catch (error: any) {
      logger.error('❌ Error subiendo foto de servicio:', error);
      throw error;
    }
  },

  // Subir múltiples fotos de servicio (usando fetch nativo para mejor compatibilidad)
  subirMultiplesFotos: async (ofertaId: number, archivos: ArchivoImagenInput[]) => {
    try {
      logger.log('📸 Subiendo múltiples fotos de servicio para oferta:', ofertaId);

      if (!archivos?.length) {
        throw new Error('No hay archivos para subir');
      }

      // Obtener token y baseURL
      const token = await getItem('authToken');
      if (!token) {
        throw new Error('No hay token de autenticación disponible');
      }

      const baseURL = await getBaseURL();
      const uploadURL = `${baseURL}/servicios/fotos-servicios/subir_multiple/`;

      // Crear FormData
      const formData = new FormData();
      formData.append('oferta_servicio', ofertaId.toString());

      for (let index = 0; index < archivos.length; index += 1) {
        const archivo = archivos[index];
        await appendImagenFormData(formData, 'fotos', {
          uri: archivo.uri,
          type: archivo.type || 'image/jpeg',
          name: archivo.name || `foto_servicio_${index + 1}_${Date.now()}.jpg`,
        });
      }

      logger.log('📤 Enviando FormData a:', uploadURL);
      logger.log('📋 Número de fotos:', archivos.length);

      // Usar fetch nativo en lugar de axios para mejor compatibilidad con FormData
      const response = await fetch(uploadURL, {
        method: 'POST',
        headers: {
          'Authorization': `Token ${token}`,
          // NO incluir Content-Type - fetch lo maneja automáticamente para FormData
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.error || 'Error al subir fotos'}`);
      }

      const data = await response.json();
      logger.log('✅ Múltiples fotos de servicio subidas exitosamente:', data);
      return data;
    } catch (error: any) {
      logger.error('❌ Error subiendo múltiples fotos de servicio:', error);
      throw error;
    }
  },

  // Obtener fotos de una oferta
  obtenerFotosOferta: async (ofertaId: number) => {
    try {
      const api = await getAPI();
      const response = await api.get(`/servicios/fotos-servicios/?oferta_servicio=${ofertaId}`);
      return response.data;
    } catch (error: any) {
      logger.error('❌ Error obteniendo fotos de oferta:', error);
      throw error;
    }
  },

  // Eliminar foto de servicio
  eliminarFoto: async (fotoId: number) => {
    try {
      const api = await getAPI();
      const response = await api.delete(`/servicios/fotos-servicios/${fotoId}/`);
      logger.log('✅ Foto de servicio eliminada exitosamente');
      return response.data;
    } catch (error: any) {
      logger.error('❌ Error eliminando foto de servicio:', error);
      throw error;
    }
  }
};

export { getAPI, get, post, put, patch, del };
export default api; 