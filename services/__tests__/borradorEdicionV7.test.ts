import { borradorV7 } from '@/services/borradorEdicionV7';
import type { Edicion } from '@/services/fichaEdicionV7Service';

const base = (): Edicion => ({
  id: 1051,
  numero: '1051',
  estado: 'borrador',
  editable: true,
  vehiculo: { patente: 'JKRT42', marca: 'Toyota', modelo: 'Yaris', anio: 2019 },
  mano_obra: [{ id: 'mo-0', tipo: 'mano_obra', nombre: 'Cambio de aceite y filtro', cantidad: 1, precio_unitario_con_iva: 22000, subtotal_con_iva: 22000 }],
  repuestos: [{ id: 'rep-0', tipo: 'repuesto', nombre: 'Filtro de aceite', cantidad: 1, precio_unitario_con_iva: 9000, subtotal_con_iva: 9000 }],
  descuento: { tipo: 'ninguno', valor: '0', base: 'mano_obra' },
  comentario: '',
  calculo: { mano_obra_con_iva: 22000, repuestos_con_iva: 9000, subtotal_con_iva: 31000, descuento_con_iva: 0, total_con_iva: 31000, neto: 26050, iva: 4950 },
  total_guardado: 31000,
});

describe('Edición manual v7: borrador',
  () => {
    beforeEach(() => { borradorV7.limpiar(); borradorV7.iniciar(base()); });

    it('no está sucio al iniciar y sí al cambiar un precio',
      () => {
        expect(borradorV7.sucio()).toBe(false);
        borradorV7.actualizar({ mano_obra: [{ ...base().mano_obra[0], precio_unitario_con_iva: 23000 }] });
        expect(borradorV7.sucio()).toBe(true);
      });

    it('descartar vuelve a la última versión guardada',
      () => {
        borradorV7.actualizar({ repuestos: [], comentario: 'x' });
        borradorV7.descartar();
        expect(borradorV7.sucio()).toBe(false);
        expect(borradorV7.obtener()?.repuestos).toHaveLength(1);
      });

    it('no permite montos en blanco, en 0 ni cotización sin ítems',
      () => {
        expect(borradorV7.invalido()).toBeNull();
        borradorV7.actualizar({ repuestos: [{ ...base().repuestos[0], precio_unitario_con_iva: 0 }] });
        expect(borradorV7.invalido()).toMatch(/sin precio/);
        borradorV7.actualizar({ repuestos: [], mano_obra: [] });
        expect(borradorV7.invalido()).toMatch(/al menos un ítem/);
      });

    it('exige el valor si hay descuento',
      () => {
        borradorV7.actualizar({ descuento: { tipo: 'monto', valor: '', base: 'mano_obra' } });
        expect(borradorV7.invalido()).toMatch(/descuento/);
      });

    it('envía los ítems nuevos sin id temporal',
      () => {
        borradorV7.actualizar({ repuestos: [...base().repuestos, { id: 'nuevo-1', tipo: 'repuesto', nombre: 'Bujías', cantidad: 4, precio_unitario_con_iva: 3500, subtotal_con_iva: 14000 }] });
        const c = borradorV7.cuerpo() as { repuestos: { id: string }[] };
        expect(c.repuestos.map((r) => r.id)).toEqual(['rep-0', '']);
      });
  });
