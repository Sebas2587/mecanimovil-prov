import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TurnoVista } from '@/components/agente-taller/TurnoVista';
import {
  esBorradorGeneradoPorAgente,
  esperarPreciosYReintentarSiFaltan,
  shouldHoldRevealForPrecios,
} from '@/utils/cotizacionPreciosWeb';
import cotizacionCanalService, { type CotizacionCanal } from '@/services/cotizacionCanalService';
import type { BloqueCotizacionDesglose, BloquePreguntasAclaratorias, Turno } from '@/utils/agenteTaller/tipos';

jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy({}, { get: () => () => React.createElement(View) });
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@/design-system/motion/AnimatedPressable', () => {
  const { Pressable } = require('react-native');
  return { AnimatedPressable: Pressable };
});
jest.mock('@/design-system/motion/Transicion', () => {
  const { View } = require('react-native');
  return { Transicion: View };
});

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

describe('UX viva de cotizaciones del Agente del taller (5 requisitos)', () => {
  it('1) muestra aviso vivo de razonamiento con fase actual, porcentaje y pasos mientras espera', async () => {
    const turnoCargando: Turno = {
      id: 't-vivo',
      pedido: 'Cotiza cambio de pastillas delanteras con repuestos para ABCD12',
      progresoVivo: {
        run_id: 'run-1',
        estado: 'en_curso',
        fase_actual: 'Cotizando mano de obra y repuestos reales',
        porcentaje: 64,
        pasos: [
          { id: 'f1', texto: 'Consultando patente y ficha del vehículo', estado: 'hecho' },
          { id: 'f2', texto: 'Cotizando mano de obra y repuestos reales', estado: 'ahora' },
        ],
      },
    };

    const vista = await render(<TurnoVista turno={turnoCargando} activo onElegir={jest.fn()} />);

    expect(vista.getByTestId('agente-razonamiento-vivo')).toBeTruthy();
    expect(vista.getByText('64%')).toBeTruthy();
    expect(vista.getByText('Consultando patente y ficha del vehículo')).toBeTruthy();
    expect(vista.getAllByText('Cotizando mano de obra y repuestos reales').length).toBeGreaterThanOrEqual(1);
  });

  it('2 y 3) muestra automáticamente la cotización creada en el mismo turno y permite desplegar/colapsar y afinar dentro del agente', async () => {
    const onElegir = jest.fn();
    const cardCotizacion: BloqueCotizacionDesglose = {
      tipo: 'cotizacion_desglose',
      cotizacion_id: 901,
      folio: 'COT-901',
      estado: 'borrador',
      verificado_en_bd: true,
      expandido_por_defecto: true,
      titulo: 'Cotización COT-901 · Cambio de pastillas delanteras',
      cliente: 'Carlos Pérez',
      vehiculo: 'Toyota Yaris 2019',
      patente: 'ABCD12',
      servicio: 'Cambio de pastillas delanteras',
      mano_obra_clp: 45000,
      mano_obra_fmt: '$45.000',
      repuestos: [
        {
          nombre: 'Juego pastillas delanteras Bosch',
          cantidad: 1,
          precio_unitario_clp: 38000,
          precio_fmt: '$38.000',
          subtotal_clp: 38000,
          subtotal_fmt: '$38.000',
          tienda: 'AutoPlanet',
          url: 'https://www.autoplanet.cl/producto/pastillas-yaris',
        },
      ],
      costo_repuestos_clp: 38000,
      costo_repuestos_fmt: '$38.000',
      subtotal_neto_clp: 83000,
      subtotal_neto_fmt: '$83.000',
      iva_clp: 15770,
      iva_fmt: '$15.770',
      total_clp: 98770,
      total_fmt: '$98.770',
      solo_taller: {
        costo_repuestos_clp: 38000,
        costo_repuestos_fmt: '$38.000',
        mano_obra_clp: 45000,
        mano_obra_fmt: '$45.000',
        margen_estimado_clp: 45000,
        margen_estimado_fmt: '$45.000',
      },
    };

    const turnoCreada: Turno = {
      id: 't-creada',
      pedido: 'sí',
      respuesta: {
        titulo: 'Cotización #901 creada',
        texto: 'Creé la cotización #901 de Cambio de pastillas delanteras para Carlos Pérez ($98.770).',
        bloquesUi: [cardCotizacion],
        cotizacion: cardCotizacion,
        pasosRazonamiento: [{ texto: 'Guardando y verificando en base de datos', estado: 'hecho' }],
      },
    };

    const vista = await render(<TurnoVista turno={turnoCreada} activo onElegir={onElegir} />);

    // Visible inmediatamente sin segundo mensaje
    expect(vista.getByTestId('cotizacion-card-901')).toBeTruthy();
    expect(vista.getByText('Verificado en BD')).toBeTruthy();
    expect(vista.getByText('Juego pastillas delanteras Bosch')).toBeTruthy();
    expect(vista.getByText('Solo taller (costos y margen interno)')).toBeTruthy();
    expect(vista.getAllByText('$98.770').length).toBeGreaterThanOrEqual(1);

    // Acción "Afinar con el agente" dentro de la screen del agente
    await fireEvent.press(vista.getByLabelText('Afinar con el agente'));
    expect(onElegir).toHaveBeenCalledWith(expect.stringContaining('COT-901'));

    // Colapsar y volver a desplegar dentro de la screen del agente
    const toggleColapsar = vista.getByLabelText('Colapsar Cotización COT-901 · Cambio de pastillas delanteras');
    await fireEvent.press(toggleColapsar);
    expect(vista.queryByText('Juego pastillas delanteras Bosch')).toBeNull();

    const toggleDesplegar = vista.getByLabelText('Desplegar Cotización COT-901 · Cambio de pastillas delanteras');
    await fireEvent.press(toggleDesplegar);
    expect(vista.getByText('Juego pastillas delanteras Bosch')).toBeTruthy();
  });

  it('4) renderiza preguntas aclaratorias con chips tocables y envía la opción elegida al agente', async () => {
    const onElegir = jest.fn();
    const bloquePreguntas: BloquePreguntasAclaratorias = {
      tipo: 'preguntas_aclaratorias',
      titulo: 'Para afinar tu cotización',
      contexto: 'Responde tocando una opción o escribiendo el detalle.',
      preguntas: [
        {
          id: 'alcance_frenos',
          campo: 'servicio',
          pregunta: 'En frenos, ¿qué trabajo exacto necesitas cotizar?',
          opciones: [
            { etiqueta: 'Pastillas delanteras', envia: 'Pastillas de freno delanteras con repuestos' },
            { etiqueta: 'Balatas traseras', envia: 'Cambio de balatas traseras con repuestos' },
          ],
        },
      ],
    };

    const turnoPreg: Turno = {
      id: 't-preg',
      pedido: 'Hazme una cotización de frenos',
      respuesta: {
        titulo: 'Para afinar tu cotización',
        texto: 'Antes de armar la cotización, ayúdame a confirmar estos datos:',
        bloquesUi: [bloquePreguntas],
      },
    };

    const vista = await render(<TurnoVista turno={turnoPreg} activo onElegir={onElegir} />);

    expect(vista.getByTestId('preguntas-aclaratorias-card')).toBeTruthy();
    expect(vista.getByText('1. En frenos, ¿qué trabajo exacto necesitas cotizar?')).toBeTruthy();
    await fireEvent.press(vista.getByLabelText('Pastillas delanteras'));
    expect(onElegir).toHaveBeenCalledWith('Pastillas de freno delanteras con repuestos');
  });

  it('5) abrir una cotización creada por el agente NO dispara búsqueda web ni recotiza precios guardados', async () => {
    const spyEsperar = jest.spyOn(cotizacionCanalService, 'esperarPreciosWeb').mockResolvedValue({} as CotizacionCanal);
    const spyCotizar = jest.spyOn(cotizacionCanalService, 'cotizarItems').mockResolvedValue({
      cotizacion: {} as CotizacionCanal,
      agregados: [],
      busqueda_web: false,
    });

    const cotCreadaPorAgente = {
      id: 901,
      servicio_nombre: 'Cambio de pastillas delanteras',
      mano_obra_clp: 45000,
      costo_repuestos_clp: 38000,
      total_clp: 98770,
      repuestos: [
        {
          id: 'rep-agente-1',
          nombre: 'Juego pastillas delanteras Bosch',
          cantidad: 1,
          precio_unitario_clp: 38000,
          subtotal_clp: 38000,
          tienda: 'AutoPlanet',
          certeza: 'confirmado',
        },
      ],
      metadata: {
        origen: 'agente_ia',
        creada_por_agente_dueno: true,
        busqueda_web_estado: 'ok',
      },
    } as unknown as CotizacionCanal;

    expect(esBorradorGeneradoPorAgente(cotCreadaPorAgente)).toBe(true);
    expect(shouldHoldRevealForPrecios(cotCreadaPorAgente)).toBe(false);

    // Incluso si llegara una marca antigua de busqueda_web_estado='pendiente', al ser del agente del dueño NO bloquea ni re-busca
    const cotConMarcaPendiente = {
      ...cotCreadaPorAgente,
      metadata: { origen: 'ia', creada_por_agente_dueno: true, busqueda_web_estado: 'pendiente' },
    } as unknown as CotizacionCanal;

    expect(esBorradorGeneradoPorAgente(cotConMarcaPendiente)).toBe(true);
    expect(shouldHoldRevealForPrecios(cotConMarcaPendiente)).toBe(false);

    const resultado = await esperarPreciosYReintentarSiFaltan(cotCreadaPorAgente);
    expect(spyEsperar).not.toHaveBeenCalled();
    expect(spyCotizar).not.toHaveBeenCalled();
    expect(resultado.repuestos?.[0]?.precio_unitario_clp).toBe(38000);
    expect(resultado.total_clp).toBe(98770);

    spyEsperar.mockRestore();
    spyCotizar.mockRestore();
  });
});
