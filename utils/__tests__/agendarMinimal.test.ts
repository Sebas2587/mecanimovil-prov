import {
  construirBloquesHora,
  etiquetaBotonConfirmar,
  etiquetaMesVentana,
  etiquetaSubtituloAgendada,
  generarContenidoIcs,
  generarVentanaDias,
} from '@/utils/agendarMinimal';

describe('agendarMinimal', () => {
  it('genera ventanas de 6 días y permite avanzar a fechas más lejanas', () => {
    const hoy = new Date(2027, 0, 4, 12, 0, 0);
    const w0 = generarVentanaDias(['2027-01-04', '2027-01-06'], 0, hoy);
    expect(w0).toHaveLength(6);
    expect(w0[0]).toMatchObject({ iso: '2027-01-04', diaSemana: 'Lun', numero: '4', disponible: true });
    expect(w0[1]).toMatchObject({ iso: '2027-01-05', diaSemana: 'Mar', numero: '5', disponible: false });
    expect(etiquetaMesVentana(w0)).toBe('Enero 2027');

    const w1 = generarVentanaDias(null, 1, hoy);
    expect(w1[0].iso).toBe('2027-01-10');
  });

  it('marca ocupadas solo las horas realmente ocupadas según disponibilidad del servidor', () => {
    const bloques = construirBloquesHora({
      proveedor_disponible: true,
      grilla_horaria: ['09:00', '10:30', '12:00', '15:00', '16:30', '17:30'],
      slots_disponibles: [
        { hora: '09:00' },
        { hora: '10:30' },
        { hora: '12:00' },
        { hora: '16:30' },
        { hora: '17:30' },
      ],
    });
    expect(bloques.find((b) => b.hora === '15:00')?.ocupada).toBe(true);
    expect(bloques.find((b) => b.hora === '10:30')?.ocupada).toBe(false);

    const sinDatos = construirBloquesHora(null);
    expect(sinDatos.every((b) => !b.ocupada)).toBe(true);
  });

  it('formatea etiquetas de confirmación y genera .ics válido', () => {
    expect(etiquetaBotonConfirmar('2027-01-06', '10:30')).toBe('Confirmar miércoles 6, 10:30');
    expect(etiquetaSubtituloAgendada('2027-01-06', '10:30')).toBe('Miércoles 6 de enero · 10:30');

    const ics = generarContenidoIcs({
      titulo: 'Pastillas de freno · JKRT 42',
      descripcion: 'Camila Rojas · Toyota Yaris',
      ubicacion: 'Taller',
      fechaIso: '2027-01-06',
      horaInicio: '10:30',
      duracionMinutos: 60,
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;TZID=America/Santiago:20270106T103000');
    expect(ics).toContain('DTEND;TZID=America/Santiago:20270106T113000');
    expect(ics).toContain('SUMMARY:Pastillas de freno · JKRT 42');
    expect(ics).toContain('END:VCALENDAR');
  });
});
