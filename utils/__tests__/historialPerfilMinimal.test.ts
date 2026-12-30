import type { CotizacionCanal } from '@/services/cotizacionCanalService';
import {
  agruparHistorialCotizaciones,
  contarHistorial,
  fechaHistorialLegible,
} from '@/utils/historialCotizacionesMinimal';
import { resumenHorarioTaller, telefonoLegible } from '@/utils/perfilTallerMinimal';

function cot(parcial: Partial<CotizacionCanal> & { id: number }): CotizacionCanal {
  return {
    conversation: null,
    estado: 'enviada',
    modalidad: 'taller',
    vehiculo_marca: 'Toyota',
    vehiculo_modelo: 'Yaris',
    vehiculo_patente: 'JKRT42',
    vehiculo_cilindraje: '',
    vehiculo_vin: '',
    tipo_motor: '',
    tipo_motor_label: '',
    aviso_motor: '',
    servicio_nombre: 'Cambio de aceite',
    descripcion_problema: '',
    repuestos: [],
    mano_obra_clp: 0,
    total_clp: 62000,
    cliente_nombre: 'Camila Rojas',
    creado_en: '2026-08-03T15:00:00Z',
    ...parcial,
  } as CotizacionCanal;
}

describe('historial de cotizaciones minimalista', () => {
  const lista = [
    cot({ id: 1, estado: 'aceptada', enviada_en: '2026-12-12T15:00:00Z' }),
    cot({ id: 2, enviada_en: '2026-08-03T15:00:00Z' }),
    cot({ id: 3, estado: 'aceptada', vehiculo_marca: 'Mazda', vehiculo_modelo: '3', vehiculo_patente: 'BBCD21', cliente_nombre: 'Diego Soto', enviada_en: '2026-12-18T15:00:00Z' }),
    cot({ id: 4, estado: 'rechazada', vehiculo_marca: 'nissan', vehiculo_modelo: 'versa', vehiculo_patente: 'KLMN55', enviada_en: '2026-12-22T15:00:00Z' }),
    cot({ id: 5, vehiculo_marca: '', vehiculo_modelo: '', vehiculo_patente: '' }),
  ];

  it('agrupa por marca y modelo, con lo más reciente primero', () => {
    const grupos = agruparHistorialCotizaciones(lista);
    expect(grupos.map((g) => [g.titulo, g.items.map((i) => i.cotizacion.id)])).toEqual([
      ['Nissan Versa', [4]],
      ['Mazda 3', [3]],
      ['Toyota Yaris', [1, 2]],
      ['Sin marca ni modelo', [5]],
    ]);
    expect(contarHistorial(grupos)).toBe(5);
    expect(grupos[2].items[0].fecha).toBe('12 dic 2026');
    expect(grupos[2].items[0].estado).toBe('Aprobada');
  });

  it('filtra aprobadas y sin respuesta con los estados reales', () => {
    expect(contarHistorial(agruparHistorialCotizaciones(lista, { filtro: 'aprobadas' }))).toBe(2);
    const sinRespuesta = agruparHistorialCotizaciones(lista, { filtro: 'sin_respuesta' });
    expect(sinRespuesta.flatMap((g) => g.items.map((i) => i.cotizacion.id)).sort()).toEqual([2, 5]);
  });

  it('busca por patente, marca o servicio', () => {
    expect(contarHistorial(agruparHistorialCotizaciones(lista, { busqueda: 'bbcd' }))).toBe(1);
    expect(contarHistorial(agruparHistorialCotizaciones(lista, { busqueda: 'versa' }))).toBe(1);
    expect(contarHistorial(agruparHistorialCotizaciones(lista, { busqueda: 'nada' }))).toBe(0);
  });

  it('no inventa fechas', () => {
    expect(fechaHistorialLegible(null)).toBe('');
    expect(fechaHistorialLegible('no-es-fecha')).toBe('');
  });
});

describe('datos del perfil', () => {
  it('resume horarios reales agrupando días seguidos', () => {
    const dias = [0, 1, 2, 3, 4].map((d) => ({ dia_semana: d, activo: true, hora_inicio: '09:00:00', hora_fin: '18:30:00', duracion_slot: 60, tiempo_descanso: 0 }));
    expect(resumenHorarioTaller(dias)).toBe('Lun a vie · 9:00 a 18:30');
    expect(resumenHorarioTaller([...dias, { dia_semana: 5, activo: false, hora_inicio: '09:00:00', hora_fin: '13:00:00', duracion_slot: 60, tiempo_descanso: 0 }])).toBe('Lun a vie · 9:00 a 18:30');
    expect(resumenHorarioTaller([])).toBe('');
    expect(resumenHorarioTaller(null)).toBe('');
  });

  it('formatea teléfonos chilenos y respeta otros textos', () => {
    expect(telefonoLegible('56987654321')).toBe('+56 9 8765 4321');
    expect(telefonoLegible('+56 9 8765 4321')).toBe('+56 9 8765 4321');
    expect(telefonoLegible('')).toBe('');
    expect(telefonoLegible('223334444')).toBe('223334444');
  });
});
