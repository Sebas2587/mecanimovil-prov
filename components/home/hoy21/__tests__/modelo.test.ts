import { agendaDeHoy, construirItemsHoy, filtrarItems, type EntradaHoy } from '../modelo';

const ahora = new Date('2026-12-24T12:00:00');

function cot(id: number, extra: Record<string, unknown> = {}): any {
  return {
    id,
    estado: 'borrador',
    servicio_nombre: `Servicio ${id}`,
    cliente_nombre: 'Ana',
    vehiculo_marca: 'Kia',
    vehiculo_modelo: 'Rio',
    vehiculo_patente: `AB${id}`,
    total_clp: 45000,
    creado_en: '2026-12-24T11:00:00',
    ...extra,
  };
}

function cita(id: number, extra: Record<string, unknown> = {}): any {
  return {
    id,
    estado: 'activa',
    fecha_servicio: '2026-12-24',
    hora_servicio: '15:00:00',
    detalle: { cliente_nombre: 'Ana', servicio_nombre: 'Frenos' },
    ...extra,
  };
}

function entrada(extra: Partial<EntradaHoy> = {}): EntradaHoy {
  return {
    cotizaciones: [],
    citas: [],
    citasListas: true,
    filas: [],
    pedidos: [],
    hayEquipo: false,
    abrirCaso: () => {},
    ahora,
    ...extra,
  };
}

describe('2.1 Hoy · modelo', () => {
  it('ordena por urgencia y da una sola acción principal por estado', () => {
    const items = construirItemsHoy(entrada({
      cotizaciones: [
        cot(1, { estado: 'enviada', visto_en: '2026-12-24T11:30:00', share_url: 'https://x' }),
        cot(2),
        cot(3, { estado: 'aceptada' }),
        cot(4, { estado: 'rechazada', rechazada_en: '2026-12-23T12:00:00' }),
      ],
    }));
    expect(items.map((i) => [i.estado, i.principal.etiqueta])).toEqual([
      ['revision', 'Revisar y enviar'],
      ['agendar', 'Agendar hora'],
      ['vista', 'Enviar recordatorio'],
      ['rechazada', 'Ajustar oferta'],
    ]);
    expect(filtrarItems(items, 'vista')).toHaveLength(1);
    expect(filtrarItems(items, 'todas', 'ab3')).toHaveLength(1);
  });

  it('no ofrece recordatorio sin enlace y saca las rechazadas antiguas', () => {
    const items = construirItemsHoy(entrada({
      cotizaciones: [
        cot(1, { estado: 'enviada' }),
        cot(2, { estado: 'expirada', actualizado_en: '2026-11-01T12:00:00' }),
      ],
    }));
    expect(items.map((i) => i.principal.etiqueta)).toEqual(['Ver cotización']);
  });

  it('pide mecánico solo si hay equipo y la cita es futura', () => {
    const base = {
      cotizaciones: [cot(1, { estado: 'aceptada', tiene_horario_agendado: true, cita_personal_id: 9 })],
      citas: [cita(9, { fecha_servicio: '2026-12-28' })],
    };
    expect(construirItemsHoy(entrada(base))).toHaveLength(0);
    expect(construirItemsHoy(entrada({ ...base, hayEquipo: true }))[0].principal.etiqueta).toBe('Asignar mecánico');
  });

  it('no duplica el caso cuando la cita de hoy ya toca', () => {
    const items = construirItemsHoy(entrada({
      hayEquipo: true,
      cotizaciones: [cot(1, { estado: 'aceptada', tiene_horario_agendado: true, cita_personal_id: 9 })],
      citas: [cita(9)],
      filas: [{ cotizacion_id: 1, estado_normalizado: 'aceptado_agendado' } as any],
    }));
    expect(items.map((i) => i.id)).toEqual(['cita-9']);
    expect(agendaDeHoy([cita(9), cita(10, { fecha_servicio: '2026-12-25' })], ahora)).toHaveLength(1);
  });

  it('conserva solicitudes del pipeline y pedidos del marketplace', () => {
    const items = construirItemsHoy(entrada({
      filas: [{
        tipo_entidad: 'solicitud_publica', entidad_id: 'a', cliente_nombre: 'Leo',
        estado_normalizado: 'nuevo', listo_para_enviar: true,
      } as any],
      pedidos: [{ id: 'p1', titulo: 'Scanner', cliente: 'Eva', resumen: '', abrir: () => {} }],
    }));
    expect(items.map((i) => i.estado)).toEqual(['revision', 'pedido']);
  });
});
