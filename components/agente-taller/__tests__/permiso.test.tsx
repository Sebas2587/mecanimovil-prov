import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TurnoVista } from '@/components/agente-taller/TurnoVista';
import type { Turno } from '@/utils/agenteTaller/tipos';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return { Check: View, CheckCircle2: View, ShieldAlert: View };
});
jest.mock('@/design-system/motion/AnimatedPressable', () => {
  const { Pressable } = require('react-native');
  return { AnimatedPressable: Pressable };
});
jest.mock('@/design-system/motion/Transicion', () => {
  const { View } = require('react-native');
  return { Transicion: View };
});

describe('TurnoVista — tarjeta de permiso v2 y pasos reales', () => {
  it('muestra pasos ejecutados, tarjeta de permiso y envía el token al aprobar', async () => {
    const onElegir = jest.fn();
    const turno: Turno = {
      id: 't-1',
      pedido: 'Pon en línea el cambio de pastillas',
      respuesta: {
        texto: 'Poner en línea «Cambio de pastillas». No he cambiado nada: confirma para aplicarlo.',
        pasos: ['Consulté y clasifiqué los servicios del taller', 'Preparé permiso para cambiar un servicio'],
        permiso: {
          tipo: 'servicio',
          titulo: 'Permiso requerido: poner en línea servicio',
          accionEtiqueta: 'Sí, poner en línea',
          resumen: 'Poner en línea «Cambio de pastillas».',
          canal: 'Catálogo del taller',
          envioAutomatico: true,
          detalles: [
            { titulo: 'Cambio de pastillas', detalle: 'Todas las marcas', meta: '$35.000' },
            { titulo: 'Estado en línea', detalle: 'Antes: Pausado', meta: 'En línea' },
          ],
          token: 'tok-pub-1',
        },
      },
    };

    const vista = await render(<TurnoVista turno={turno} activo onElegir={onElegir} />);

    expect(vista.getByText('Consulté y clasifiqué los servicios del taller')).toBeTruthy();
    expect(vista.getByText('Permiso requerido')).toBeTruthy();
    expect(vista.getByText('Catálogo del taller')).toBeTruthy();
    expect(vista.getByText('Cambio de pastillas')).toBeTruthy();

    await fireEvent.press(vista.getByText('Sí, poner en línea'));
    expect(onElegir).toHaveBeenCalledWith('sí', 'tok-pub-1');

    await fireEvent.press(vista.getByText('Cancelar'));
    expect(onElegir).toHaveBeenCalledWith('no');

    await fireEvent.press(vista.getByText('Pedir cambios'));
    expect(onElegir).toHaveBeenCalledWith('Quiero ajustar algo antes de aprobarlo');
  });
});
