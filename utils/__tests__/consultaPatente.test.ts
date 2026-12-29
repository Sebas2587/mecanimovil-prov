import {
  camposFichaVehiculo,
  clasificarErrorPatente,
  formatearPatenteIngreso,
  mapearConsultaPatente,
} from '@/utils/consultaPatente';

describe('consultaPatente utils', () => {
  it('formatea en mayúsculas con separación automática tras el 4.º carácter', () => {
    expect(formatearPatenteIngreso('jkrt42')).toBe('JKRT 42');
    expect(formatearPatenteIngreso('ab-cd 1234')).toBe('ABCD 12');
    expect(formatearPatenteIngreso('abc')).toBe('ABC');
    expect(formatearPatenteIngreso('abcd')).toBe('ABCD');
  });

  it('mapea respuesta de API y solo entrega en la ficha los campos con valor real', () => {
    const parcial = mapearConsultaPatente(
      {
        patente: 'JKRT42',
        marca_nombre: 'Toyota',
        modelo_nombre: 'Yaris',
        year: 2019,
        cilindraje: null,
        motor: '',
        tipo_motor: 'BENCINA',
        vin: null,
      },
      'JKRT42',
    );
    const campos = camposFichaVehiculo(parcial);
    expect(campos.map((c) => c.label)).toEqual(['Marca', 'Modelo', 'Año', 'Combustible']);
    expect(campos.find((c) => c.key === 'combustible')?.value).toBe('Bencina');
    expect(parcial.vin).toBe('');
  });

  it('clasifica errores de patente sin perder el motivo', () => {
    expect(clasificarErrorPatente({ response: { status: 404 } }).esCuota).toBe(false);
    expect(clasificarErrorPatente({ response: { status: 500 } }).mensaje).toMatch(/no respondió/i);
    expect(clasificarErrorPatente({ code: 'ERR_NETWORK' }).mensaje).toMatch(/conexión/i);
  });
});
