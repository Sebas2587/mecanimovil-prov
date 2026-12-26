/** Puertos reales del Agente del taller sobre la API existente. */
import { getAPI, modelosAPI } from '@/services/api';
import { catalogosAPI, serviciosProveedorAPI } from '@/services/serviciosApi';
import cotizacionCanalService, { type RepuestoCotizacion } from '@/services/cotizacionCanalService';
import agenteIaService from '@/services/agenteIaService';
import { fetchAllPaginated } from '@/utils/fetchPaginated';
import { filasBorrador } from '@/utils/asistenteTaller/agenteConsulta';
import type { Puertos, Referencia } from '@/utils/agenteTaller/tipos';

type CatalogoFila = { id: number; nombre: string; requiere_repuestos?: boolean };

export function referenciaDeLinea(linea: RepuestoCotizacion): Referencia {
  const precio = Math.round(Number(linea.precio_unitario_clp) || 0);
  const url = linea.url_referencia || linea.url_producto || '';
  const tienda = linea.tienda_referencia || '';
  const historial = /taller|historial|catalogo/i.test(String(linea.fuente_repuesto || ''));
  return {
    nombre: linea.nombre,
    precio: precio > 0 ? precio : null,
    tienda,
    url,
    origen: precio <= 0 ? 'sin_resultado' : url ? 'tienda' : historial ? 'taller' : 'estimado',
  };
}

export function crearPuertos(): Puertos {
  let marcas: Promise<Array<{ id: number; nombre: string }>> | null = null;
  let catalogo: Promise<Array<{ id: number; nombre: string; requiereRepuestos?: boolean }>> | null = null;
  const recordar = <T>(promesa: Promise<T>, olvidar: () => void) => promesa.catch((error) => {
    olvidar();
    throw error;
  });

  return {
    misServicios: () => serviciosProveedorAPI.obtenerMisServicios(),

    marcas: () => {
      marcas ??= recordar(
        getAPI().then(async (api) => {
          const { data } = await api.get('/servicios/proveedor/mis-servicios/mis_marcas/');
          const propias = (Array.isArray(data) ? data : data?.marcas) ?? [];
          return propias.length ? propias : catalogosAPI.obtenerMarcas();
        }),
        () => { marcas = null; },
      );
      return marcas;
    },

    modelos: (marcaId) => modelosAPI.obtenerModelosPorMarca(marcaId),

    catalogo: () => {
      catalogo ??= recordar(
        getAPI().then(async (api) => {
          const filas = await fetchAllPaginated<CatalogoFila>(
            (url) => api.get(url),
            '/servicios/servicios/?page_size=100',
            { baseURL: (api.defaults?.baseURL as string) || '' },
          );
          return filas.map((s) => ({ id: s.id, nombre: s.nombre, requiereRepuestos: s.requiere_repuestos }));
        }),
        () => { catalogo = null; },
      );
      return catalogo;
    },

    repuestosDeServicio: (servicioId) => catalogosAPI.obtenerRepuestosPorServicio(servicioId),

    /**
     * La búsqueda web del servidor trabaja sobre un borrador de cotización:
     * se crea uno vacío (sin IA ni cuota), se cotizan las líneas y se descarta.
     */
    buscarPrecios: async ({ servicio, vehiculo, repuestos }) => {
      const { cotizacion } = await cotizacionCanalService.crearBorrador({
        cliente_nombre: 'Referencia de precios (Agente del taller)',
        servicio_nombre: servicio,
        vehiculo,
        modalidad: 'taller',
      });
      try {
        const cotizado = await cotizacionCanalService.cotizarItems(cotizacion.id, { nombres: repuestos.slice(0, 12) });
        let final = cotizado.cotizacion;
        if (final.metadata?.busqueda_web_estado === 'pendiente') {
          final = await cotizacionCanalService.esperarPreciosWeb(cotizacion.id, { intervalMs: 2000, maxMs: 90_000 });
        }
        return (final.repuestos ?? []).map(referenciaDeLinea);
      } finally {
        await cotizacionCanalService.eliminar(cotizacion.id).catch(() => {});
      }
    },

    crear: async (datos) => {
      await serviciosProveedorAPI.crearServicio(datos);
    },

    actualizar: async (ofertaId, datos) => {
      const api = await getAPI();
      await api.patch(`/servicios/proveedor/mis-servicios/${ofertaId}/`, datos);
    },

    consultarLibre: async ({ texto, hiloId, historial }) => {
      try {
        const r = await agenteIaService.consultarDueno({ texto, hilo_id: hiloId, historial });
        let filas = r.filas ?? [];
        const cotizacionId = r.enlace?.cotizacion_id;
        if (cotizacionId && r.enlace?.busqueda_pendiente) {
          try {
            filas = filasBorrador(await cotizacionCanalService.esperarPreciosWeb(cotizacionId));
          } catch {
            /* Queda el desglose que el borrador alcanzó a armar. */
          }
        }
        return {
          hiloId: r.hilo_id,
          titulo: r.titulo && r.titulo !== 'Agente del taller' ? r.titulo : undefined,
          texto: r.resumen || r.error || 'El agente no devolvió respuesta.',
          filas: filas.map((f) => ({ titulo: f.titulo, detalle: f.detalle, meta: f.meta })),
          pasos: (r.pasos ?? []).map((p) => p.texto),
          enlace: cotizacionId ? { etiqueta: 'Abrir cotización', ruta: `/cotizacion-canal/${cotizacionId}` } : undefined,
          opciones: r.confirmacion?.tipo === 'accion' ? [{ etiqueta: r.confirmacion.etiqueta, envia: 'sí' }] : undefined,
        };
      } catch {
        return {
          texto: 'El asistente del servidor no respondió. Puedo seguir consultando, creando o modificando tus servicios.',
          opciones: [
            { etiqueta: '¿Qué servicios tengo?', envia: '¿Qué servicios tengo?' },
            { etiqueta: 'Reintentar', envia: texto },
          ],
        };
      }
    },
  };
}
