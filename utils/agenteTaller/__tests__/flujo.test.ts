import type { ServicioOferta } from '@/services/serviciosApi';
import { ESTADO_INICIAL, leerRepuestos, responder } from '@/utils/agenteTaller/flujo';
import type { EstadoAgente, Puertos, Respuesta } from '@/utils/agenteTaller/tipos';

const oferta = {
  id: 7, servicio: 1, servicio_info: { id: 1, nombre: 'Cambio de aceite' },
  marca_vehiculo_seleccionada: null, modelo_vehiculo_seleccionado: null,
  tipo_servicio: 'con_repuestos', disponible: true,
  costo_mano_de_obra_sin_iva: '20000', costo_repuestos_sin_iva: '30000',
  repuestos_seleccionados: [{ id: 5, cantidad: 1, precio: 30000, marca_repuesto: 'Mann' }],
  repuestos_info: [{ id: 5, nombre: 'Filtro de aceite' }],
  detalles_adicionales: 'Incluye revisión de niveles',
} as unknown as ServicioOferta;

function puertos(ofertas: ServicioOferta[] = [oferta]) {
  return {
    misServicios: jest.fn(async () => ofertas),
    marcas: jest.fn(async () => [{ id: 3, nombre: 'Toyota' }]),
    modelos: jest.fn(async () => [{ id: 4, nombre: 'Yaris' }]),
    catalogo: jest.fn(async () => [
      { id: 1, nombre: 'Cambio de aceite' },
      { id: 2, nombre: 'Cambio de pastillas de freno', requiereRepuestos: true },
    ]),
    repuestosDeServicio: jest.fn(async () => []),
    buscarPrecios: jest.fn(async ({ repuestos }: { repuestos: string[] }) => repuestos.map((nombre) => ({
      nombre, precio: 25000, tienda: 'Tienda de prueba', url: 'https://example.test/p', origen: 'tienda' as const,
    }))),
    crear: jest.fn(async () => {}),
    actualizar: jest.fn(async () => {}),
    consultarLibre: jest.fn(async () => ({ texto: 'respuesta del servidor', hiloId: 9 })),
  } satisfies Puertos;
}

async function conversar(p: Puertos, mensajes: string[], puedeEditarServicios = true) {
  let estado: EstadoAgente = ESTADO_INICIAL;
  const respuestas: Respuesta[] = [];
  for (const m of mensajes) {
    const salida = await responder(estado, m, p, { puedeEditarServicios });
    estado = salida.estado;
    respuestas.push(salida.respuesta);
  }
  return { estado, respuestas, ultima: respuestas[respuestas.length - 1] };
}

const CREAR = ['Crear un servicio', 'Cambio de pastillas de freno', 'Toyota', 'Yaris', 'Con repuestos', 'pastillas', 'Sí, buscar precios'];

describe('Agente del taller', () => {
  it('lista los servicios reales del taller', async () => {
    const p = puertos();
    const { ultima } = await conversar(p, ['¿Qué servicios tengo configurados?']);
    expect(p.misServicios).toHaveBeenCalled();
    expect(JSON.stringify(ultima)).toContain('Cambio de aceite');
    expect(p.consultarLibre).not.toHaveBeenCalled();
  });

  it('manda las preguntas libres al asistente del servidor', async () => {
    const p = puertos();
    const { ultima, estado } = await conversar(p, ['¿cómo me fue esta semana?']);
    expect(ultima.texto).toBe('respuesta del servidor');
    expect(estado.hiloId).toBe(9);
  });

  it('pregunta paso a paso, busca precios y no guarda sin confirmar', async () => {
    const p = puertos();
    const { respuestas, estado } = await conversar(p, CREAR);
    expect(respuestas[0].texto).toMatch(/Qué servicio/);
    expect(respuestas[1].texto).toMatch(/vehículos/);
    expect(p.buscarPrecios).toHaveBeenCalledWith(expect.objectContaining({
      vehiculo: expect.objectContaining({ marca: 'Toyota', modelo: 'Yaris' }),
      repuestos: ['pastillas'],
    }));
    expect(estado.flujo?.paso).toBe('precios');
    expect(p.crear).not.toHaveBeenCalled();
  });

  it('valida, permite modificar y crea solo al confirmar', async () => {
    const p = puertos();
    const previo = await conversar(p, [...CREAR, 'usar referencia', '30 mil']);
    expect(previo.estado.flujo?.paso).toBe('confirmar');
    expect(p.crear).not.toHaveBeenCalled();
    let { estado } = previo;
    for (const m of ['cambia la mano de obra a 35000', 'Confirmar']) {
      ({ estado } = await responder(estado, m, p, { puedeEditarServicios: true }));
    }
    expect(p.crear).toHaveBeenCalledWith(expect.objectContaining({
      servicio: 2, marca_vehiculo_seleccionada: 3, modelo_vehiculo_seleccionado: 4,
      costo_mano_de_obra_sin_iva: 35000, costo_repuestos_sin_iva: 25000,
    }));
    expect(estado.flujo).toBeNull();
  });

  it('dice que no hay precio cuando la búsqueda falla, sin inventarlo', async () => {
    const p = puertos();
    p.buscarPrecios.mockRejectedValueOnce(new Error('sin red'));
    const { ultima, estado } = await conversar(p, CREAR);
    expect(JSON.stringify(ultima)).toMatch(/no (pude|está|encontr)/i);
    expect(estado.flujo?.repuestos.every((r) => !r.precio)).toBe(true);
  });

  it('no duplica un servicio ya configurado', async () => {
    const p = puertos();
    const { ultima } = await conversar(p, ['Crear un servicio', 'Cambio de aceite', 'Todas las marcas']);
    expect(ultima.texto).toMatch(/Ya tienes/);
    expect(p.crear).not.toHaveBeenCalled();
  });

  it('al cambiar solo la mano de obra conserva repuestos y notas', async () => {
    const p = puertos();
    await conversar(p, ['Modificar precio de cambio de aceite', 'cambia la mano de obra a 22000', 'Confirmar']);
    expect(p.actualizar).toHaveBeenCalledTimes(1);
    const [id, cambios] = p.actualizar.mock.calls[0] as unknown as [number, Record<string, unknown>];
    expect(id).toBe(7);
    expect(cambios.costo_mano_de_obra_sin_iva).toBe(22000);
    expect(cambios).not.toHaveProperty('repuestos_seleccionados');
    expect(cambios).not.toHaveProperty('detalles_adicionales');
    expect(cambios).not.toHaveProperty('fotos_urls');
  });

  it('cancela sin guardar', async () => {
    const p = puertos();
    const { estado } = await conversar(p, ['Crear un servicio', 'Cancelar']);
    expect(estado.flujo).toBeNull();
    expect(p.crear).not.toHaveBeenCalled();
  });

  it('sin permiso de servicios consulta pero no crea ni modifica', async () => {
    const p = puertos();
    const { estado, ultima } = await conversar(p, ['Crear un servicio'], false);
    expect(estado.flujo).toBeNull();
    expect(ultima.texto).toMatch(/permiso/i);
  });

  it('lee cantidades y precios escritos', () => {
    expect(leerRepuestos('pastillas a 18 mil, 2 discos 30.000')).toEqual([
      { nombre: 'pastillas', cantidad: 1, precio: 18000 },
      { nombre: 'discos', cantidad: 2, precio: 30000 },
    ]);
  });
});
