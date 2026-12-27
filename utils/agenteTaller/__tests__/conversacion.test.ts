import agenteIaService from '@/services/agenteIaService';
import { preguntar, sesionNueva } from '@/services/agenteTallerService';
import { soloConsulta } from '@/utils/agenteTaller/guardia';

jest.mock('@/services/agenteIaService', () => ({
  __esModule: true,
  default: { capacidades: jest.fn(), consultarDueno: jest.fn() },
}));
jest.mock('@/services/cotizacionCanalService', () => ({ __esModule: true, default: {} }));

const capacidades = jest.mocked(agenteIaService.capacidades);
const consultar = jest.mocked(agenteIaService.consultarDueno);
const base = { ok: true, hilo_id: 4, haciendo: '', titulo: '', resumen: 'Respuesta', filas: [], memoria_ids: [] };
const no404 = { response: { status: 404 } };

beforeEach(() => jest.resetAllMocks());

describe('con un servidor que razona', () => {
  beforeEach(() => capacidades.mockResolvedValue({ razonamiento: true }));

  it('todo mensaje va al modelo, sin guion en el teléfono, y sigue el hilo', async () => {
    consultar.mockResolvedValue(base);
    const sesion = sesionNueva();
    await preguntar(sesion, 'quiero crear un servicio', []);
    await preguntar(sesion, 'todas las marcas', [{ rol: 'dueno', texto: 'quiero crear un servicio' }]);
    expect(consultar).toHaveBeenNthCalledWith(1, expect.objectContaining({ modo: 'razonamiento', texto: 'quiero crear un servicio' }));
    expect(consultar).toHaveBeenNthCalledWith(2, expect.objectContaining({ hilo_id: 4, texto: 'todas las marcas' }));
  });

  it('entrega la propuesta con su token y lo devuelve solo al confirmar', async () => {
    consultar.mockResolvedValueOnce({ ...base, confirmacion: { etiqueta: 'Sí, crear servicio', tipo: 'accion', token: 'abc' } });
    const sesion = sesionNueva();
    const r = await preguntar(sesion, 'crea alineación a 20000', []);
    expect(r.confirmacion).toEqual({ etiqueta: 'Sí, crear servicio', token: 'abc' });
    consultar.mockResolvedValueOnce(base);
    await preguntar(sesion, 'sí', [], 'abc');
    expect(consultar).toHaveBeenLastCalledWith(expect.objectContaining({ confirmar: 'abc' }));
  });

  it('mapea permiso estructurado v2 y deduplica pasos reales ejecutados', async () => {
    consultar.mockResolvedValueOnce({
      ...base,
      resumen: 'Voy a enviar este mensaje a María por WhatsApp conectado del taller.',
      pasos: [
        { texto: 'Busqué clientes del taller', estado: 'hecho' },
        { texto: 'Busqué clientes del taller', estado: 'hecho' },
        { texto: 'Preparé permiso para escribirle a un cliente', estado: 'hecho' },
      ],
      permiso: {
        tipo: 'mensaje',
        titulo: 'Permiso requerido: enviar mensaje a María',
        accion_etiqueta: 'Sí, enviar por WhatsApp',
        resumen: 'Voy a enviar este mensaje a María.',
        canal: 'WhatsApp conectado del taller',
        envio_automatico: true,
        detalles: [{ titulo: 'Destinatario', detalle: '+56988887777', meta: 'María' }],
        token: 'tok-v2',
      },
      confirmacion: { etiqueta: 'Sí, enviar por WhatsApp', tipo: 'accion', token: 'tok-v2' },
    });
    const r = await preguntar(sesionNueva(), 'escríbele a María', []);
    expect(r.pasos).toEqual([
      'Busqué clientes del taller',
      'Preparé permiso para escribirle a un cliente',
    ]);
    expect(r.permiso).toEqual({
      tipo: 'mensaje',
      titulo: 'Permiso requerido: enviar mensaje a María',
      accionEtiqueta: 'Sí, enviar por WhatsApp',
      resumen: 'Voy a enviar este mensaje a María.',
      canal: 'WhatsApp conectado del taller',
      envioAutomatico: true,
      detalles: [{ titulo: 'Destinatario', detalle: '+56988887777', meta: 'María' }],
      token: 'tok-v2',
    });
  });


  it('mapea auto_abrir de WhatsApp, link_publico y pdf_url en respuestas de envío autónomo', async () => {
    consultar.mockResolvedValueOnce({
      ...base,
      titulo: 'WhatsApp listo para enviar',
      resumen: 'Listo: emití la cotización y abro WhatsApp.',
      abrir_whatsapp: {
        telefono: '+56977776666',
        texto: 'Hola Pedro, aquí tienes tu cotización.',
        auto_abrir: true,
      },
      link_publico: 'https://mecanimovil-usuarios.vercel.app/cotizacion/abc',
      pdf_url: 'https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/abc/pdf/',
      documento_url: 'https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/abc/pdf/',
    });
    const r = await preguntar(sesionNueva(), 'sí', [], 'tok-1');
    expect(r.whatsapp).toEqual({
      telefono: '+56977776666',
      texto: 'Hola Pedro, aquí tienes tu cotización.',
      autoAbrir: true,
    });
    expect(r.linkPublico).toBe('https://mecanimovil-usuarios.vercel.app/cotizacion/abc');
    expect(r.pdfUrl).toBe('https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/abc/pdf/');
    expect(r.documentoUrl).toBe('https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/abc/pdf/');
  });

  it('no repite a ciegas una confirmación sin respuesta', async () => {
    consultar.mockRejectedValue(new Error('timeout'));
    const r = await preguntar(sesionNueva(), 'sí', [], 'abc');
    expect(r.texto).toMatch(/antes de repetirlo/);
    expect(r.opciones).toBeUndefined();
  });
});

describe('con el servidor anterior', () => {
  beforeEach(() => capacidades.mockRejectedValue(no404));

  it('no le reenvía nada que pueda escribir o contactar', async () => {
    const sesion = sesionNueva();
    for (const texto of ['crea el servicio alineación a 20000', 'sí', 'envíale la cotización a Ana', 'escríbele a Ana que está listo', 'multimarca']) {
      const r = await preguntar(sesion, texto, []);
      expect(r.texto).toMatch(/No cambié ni envié nada/);
    }
    expect(consultar).not.toHaveBeenCalled();
    expect(capacidades).toHaveBeenCalledTimes(1);
  });

  it('las consultas sí pasan', async () => {
    consultar.mockResolvedValue(base);
    await preguntar(sesionNueva(), '¿Qué hay en la agenda de hoy?', []);
    expect(consultar).toHaveBeenCalled();
  });

  it('distingue consultas de órdenes', () => {
    expect(soloConsulta('¿Quién está esperando cotización?')).toBe(true);
    expect(soloConsulta('¿Cuántos servicios tengo?')).toBe(true);
    expect(soloConsulta('dime y crea el servicio')).toBe(false);
    expect(soloConsulta('cambio de aceite 30000')).toBe(false);
  });
});

describe('si no se puede saber qué servidor es', () => {
  it('trata el fallo como sin soporte y vuelve a preguntar después', async () => {
    capacidades.mockRejectedValueOnce(new Error('red'));
    const sesion = sesionNueva();
    await preguntar(sesion, 'crea un servicio', []);
    expect(consultar).not.toHaveBeenCalled();
    expect(sesion.razona).toBeNull();
  });
});
