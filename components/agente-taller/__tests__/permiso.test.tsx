import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TurnoVista } from '@/components/agente-taller/TurnoVista';
import type { Turno } from '@/utils/agenteTaller/tipos';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return new Proxy({}, { get: () => View });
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

    expect(vista.queryByText('Consulté y clasifiqué los servicios del taller')).toBeNull();
    await fireEvent.press(vista.getByLabelText('2 pasos'));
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

  it('muestra chip de cotización con PDF/link en permiso de envío y botones de WhatsApp, Ver link y Abrir PDF al completar', async () => {
    const { Linking } = require('react-native');
    const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const onElegir = jest.fn();

    const turnoPermiso: Turno = {
      id: 't-envio-1',
      pedido: 'Envíale la cotización a Pedro',
      respuesta: {
        texto: 'Al aprobar, preparo todo con cotización, link público y PDF y abro WhatsApp listo.',
        permiso: {
          tipo: 'mensaje',
          titulo: 'Enviar cotización a Pedro',
          accionEtiqueta: 'Aprobar y abrir WhatsApp',
          resumen: 'Al aprobar, abro WhatsApp listo.',
          canal: 'WhatsApp (1 toque)',
          envioAutomatico: false,
          incluyeDocumento: true,
          detalles: [
            { titulo: 'Destinatario', detalle: '+56977776666', meta: 'Pedro' },
            { titulo: 'Cotización adjunta', detalle: 'Cambio de embrague · Link público + PDF', meta: '$215.000' },
          ],
          token: 'tok-wa-1',
        },
      },
    };
    const v1 = await render(<TurnoVista turno={turnoPermiso} activo onElegir={onElegir} />);
    expect(v1.getByText('Incluye cotización con link público y PDF')).toBeTruthy();
    expect(v1.getByText('Aprobar y abrir WhatsApp')).toBeTruthy();

    const turnoListo: Turno = {
      id: 't-envio-2',
      pedido: 'sí',
      respuesta: {
        titulo: 'WhatsApp listo para enviar',
        texto: 'Listo: emití la cotización con su link público y PDF y abro WhatsApp.',
        whatsapp: {
          telefono: '+56977776666',
          texto: 'Hola Pedro, aquí va tu cotización.',
          autoAbrir: true,
        },
        linkPublico: 'https://mecanimovil-usuarios.vercel.app/cotizacion/tok123',
        pdfUrl: 'https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/tok123/pdf/',
      },
    };
    const v2 = await render(<TurnoVista turno={turnoListo} activo onElegir={onElegir} />);
    await fireEvent.press(v2.getByText('Abrir WhatsApp'));
    await fireEvent.press(v2.getByText('Ver link'));
    await fireEvent.press(v2.getByText('Abrir PDF'));

    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('https://wa.me/56977776666?text='));
    expect(openSpy).toHaveBeenCalledWith('https://mecanimovil-usuarios.vercel.app/cotizacion/tok123');
    expect(openSpy).toHaveBeenCalledWith('https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/tok123/pdf/');
    openSpy.mockRestore();
  });
});
