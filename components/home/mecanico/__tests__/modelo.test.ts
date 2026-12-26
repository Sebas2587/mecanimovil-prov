import { resumirTrabajos, type TrabajoAsignado } from '@/components/home/mecanico/modelo';

const AHORA = new Date(2026, 11, 23, 10, 0);
const trabajo = (key: string, dia: number, extra: Partial<TrabajoAsignado> = {}) => ({
  key, fecha: new Date(2026, 11, dia), hora: '09:00', enCurso: false, terminado: false, ...extra,
}) as TrabajoAsignado;

describe('resumen del mecánico', () => {
  it('separa el trabajo en curso de los pendientes y no lista terminados', () => {
    const r = resumirTrabajos([
      trabajo('a', 23, { enCurso: true }),
      trabajo('b', 23),
      trabajo('c', 24),
      trabajo('d', 23, { terminado: true }),
    ], AHORA);
    expect(r.actual?.key).toBe('a');
    expect(r.enCurso).toBe(1);
    expect(r.pendientes.map((t) => t.key)).toEqual(['b', 'c']);
  });

  it('no muestra montos en el modelo', () => {
    expect(Object.keys(resumirTrabajos([], AHORA))).toEqual(['hoy', 'enCurso', 'semana', 'actual', 'pendientes']);
  });
});
