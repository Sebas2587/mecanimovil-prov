import { formatoCLP, soloDigitos, vistaPreviaTotal } from '@/services/registroPreciosV7Service';

describe('Lista de precios v7: vista previa', () => {
  it('suma mano de obra y repuestos con IVA y separa neto e IVA', () => {
    const r = vistaPreviaTotal(23800, [
      { cantidad: 1, precio_con_iva: 35700 },
      { cantidad: 1, precio_con_iva: 11900 },
    ]);
    expect(r.total).toBe(71400);
    expect(r.neto).toBe(60000);
    expect(r.iva).toBe(11400);
    expect(r.neto + r.iva).toBe(r.total);
  });

  it('multiplica por cantidad y cuadra con redondeo', () => {
    const r = vistaPreviaTotal(29750, [{ cantidad: 1, precio_con_iva: 23800 }]);
    expect(r.total).toBe(53550);
    expect(r.neto + r.iva).toBe(53550);
  });

  it('formatea montos CLP y limpia el teléfono', () => {
    expect(formatoCLP(71400)).toBe('$71.400');
    expect(soloDigitos('+56 9 8765 4321')).toBe('56987654321');
  });
});
