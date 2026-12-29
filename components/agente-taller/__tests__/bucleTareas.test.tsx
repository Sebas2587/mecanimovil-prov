import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TurnoVista } from '@/components/agente-taller/TurnoVista';
import { HistorialAgenteModal } from '@/components/agente-taller/HistorialAgenteModal';
import agenteIaService from '@/services/agenteIaService';
import type { Turno } from '@/utils/agenteTaller/tipos';

jest.mock('lucide-react-native', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  return new Proxy({}, { get: () => (props: any) => ReactLocal.createElement(View, props) });
});

jest.mock('@/design-system/motion/AnimatedPressable', () => {
  const ReactLocal = require('react');
  const { Pressable } = require('react-native');
  return { AnimatedPressable: (props: any) => ReactLocal.createElement(Pressable, props) };
});

jest.mock('@/design-system/motion/Transicion', () => {
  const ReactLocal = require('react');
  const { View } = require('react-native');
  return { Transicion: (props: any) => ReactLocal.createElement(View, props) };
});

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/services/agenteIaService', () => ({
  __esModule: true,
  default: {
    listarTareasDueno: jest.fn(),
    listarHilosDueno: jest.fn(),
    listarAccionesDueno: jest.fn(),
    listarAprendizajesDueno: jest.fn(),
    eliminarAprendizajeDueno: jest.fn(),
  },
}));

describe('Bucle de tareas del Agente Taller (TurnoVista + HistorialAgenteModal)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('muestra plan inicial, especialista activo, iteración y reintentos en vivo mientras trabaja', async () => {
    const turnoVivo: Turno = {
      id: 't-vivo',
      pedido: 'Crea el servicio cambio de pastillas a $35.000',
      progresoVivo: {
        run_id: 'run-vivo-1',
        estado: 'en_curso',
        fase_actual: 'Verificando catálogo del taller',
        agente_activo: 'Agente de Taller',
        iteracion_actual: 2,
        max_iteraciones: 6,
        reintentos: 1,
        porcentaje: 58,
        plan: [
          { id: 'p1', titulo: 'Revisar catálogo actual', agente_nombre: 'Agente de Taller', estado: 'hecho' },
          { id: 'p2', titulo: 'Preparar propuesta de servicio', agente_nombre: 'Agente de Taller', estado: 'en_curso' },
          { id: 'p3', titulo: 'Verificar consistencia', agente_nombre: 'Evaluador', estado: 'pendiente' },
        ],
        pasos: [
          { id: 's1', texto: 'Revisando ofertas del taller', estado: 'hecho' },
          { id: 's2', texto: 'Reintentando (1): ajustando categoría', estado: 'ahora' },
        ],
      },
    };

    const { getByText, getByTestId } = await render(
      <TurnoVista turno={turnoVivo} activo onElegir={jest.fn()} />,
    );

    expect(getByTestId('agente-razonamiento-vivo')).toBeTruthy();
    expect(getByTestId('agente-plan-pasos')).toBeTruthy();
    expect(getByText('Plan de ejecución')).toBeTruthy();
    expect(getByText('Agente de Taller')).toBeTruthy();
    expect(getByText('Iteración 2/6')).toBeTruthy();
    expect(getByText('Reintentos: 1')).toBeTruthy();
    expect(getByText('58%')).toBeTruthy();
  });

  it('muestra estado explícito Completada con éxito y Verificado en BD al terminar', async () => {
    const turnoOk: Turno = {
      id: 't-ok',
      pedido: 'Confirma el servicio',
      respuesta: {
        titulo: 'Servicio creado',
        texto: 'El servicio quedó publicado en tu catálogo.',
        tarea: {
          id: 10,
          run_id: 'run-ok-1',
          estado: 'completada',
          estado_etiqueta: 'Completada con éxito',
          titulo: 'Creación de servicio',
          verificado_en_bd: true,
          evidencia_verificacion: 'OfertaServicio #42 verificada',
          plan: [
            { id: 'p1', titulo: 'Aplicar cambio en BD', estado: 'hecho' },
            { id: 'p2', titulo: 'Verificar en BD', estado: 'hecho' },
          ],
        },
      },
    };

    const { getByText, getByTestId } = await render(
      <TurnoVista turno={turnoOk} activo onElegir={jest.fn()} />,
    );

    expect(getByTestId('agente-estado-tarea-completada')).toBeTruthy();
    expect(getByText('Completada con éxito')).toBeTruthy();
    expect(getByText('Verificado en BD')).toBeTruthy();
  });

  it('muestra estado Falló con motivo y botón Reintentar tarea funcional', async () => {
    const onElegir = jest.fn();
    const turnoErr: Turno = {
      id: 't-err',
      pedido: 'Consulta la patente ABCD12',
      respuesta: {
        texto: 'No pude consultar la patente ahora.',
        tarea: {
          id: 11,
          run_id: 'run-err-1',
          estado: 'fallida',
          estado_etiqueta: 'Falló',
          titulo: 'Consulta de patente',
          motivo_cierre: 'Timeout de GetAPI tras 2 reintentos.',
        },
      },
    };

    const { getByText, getByTestId } = await render(
      <TurnoVista turno={turnoErr} activo onElegir={onElegir} />,
    );

    expect(getByTestId('agente-estado-tarea-fallida')).toBeTruthy();
    expect(getByText('Falló')).toBeTruthy();
    expect(getByText('Timeout de GetAPI tras 2 reintentos.')).toBeTruthy();

    fireEvent.press(getByText('Reintentar tarea'));
    expect(onElegir).toHaveBeenCalledWith('Consulta la patente ABCD12');
  });

  it('muestra estado Esperando tu respuesta cuando la tarea se pausa para preguntar', async () => {
    const turnoEspera: Turno = {
      id: 't-wait',
      pedido: 'Quiero crear un servicio',
      respuesta: {
        titulo: 'Faltan datos para crear el servicio',
        texto: 'Antes de continuar con esta tarea, necesito confirmar estos datos:',
        tarea: {
          id: 12,
          run_id: 'run-wait-1',
          estado: 'esperando_respuesta',
          estado_etiqueta: 'Esperando tu respuesta',
          titulo: 'Gestión del taller',
          motivo_cierre: 'Pausada esperando tu respuesta para retomar en este mismo hilo.',
        },
      },
    };

    const { getByText, getByTestId } = await render(
      <TurnoVista turno={turnoEspera} activo onElegir={jest.fn()} />,
    );

    expect(getByTestId('agente-estado-tarea-esperando_respuesta')).toBeTruthy();
    expect(getByText('Esperando tu respuesta')).toBeTruthy();
  });

  it('muestra pestaña Tareas en HistorialAgenteModal y abre el hilo al tocar una tarea', async () => {
    const onAbrirHilo = jest.fn();
    const onCerrar = jest.fn();
    (agenteIaService.listarTareasDueno as jest.Mock).mockResolvedValue({
      tareas: [
        {
          id: 99,
          run_id: 'run-hist-99',
          hilo_id: 7,
          estado: 'completada',
          estado_etiqueta: 'Completada con éxito',
          titulo: 'Cotización con repuestos',
          resultado_resumen: 'Cotización #88 lista y verificada.',
          verificado_en_bd: true,
          porcentaje: 100,
          actualizado_en: '2026-12-28T18:00:00Z',
        },
      ],
      activas_count: 0,
      total: 1,
    });
    (agenteIaService.listarHilosDueno as jest.Mock).mockResolvedValue([]);
    (agenteIaService.listarAccionesDueno as jest.Mock).mockResolvedValue([]);
    (agenteIaService.listarAprendizajesDueno as jest.Mock).mockResolvedValue([]);

    const { getByText } = await render(
      <HistorialAgenteModal
        visible
        tabInicial="tareas"
        onCerrar={onCerrar}
        onAbrirHilo={onAbrirHilo}
        onNuevaConversacion={jest.fn()}
      />,
    );

    await waitFor(() => {
      expect(getByText('Cotización con repuestos')).toBeTruthy();
    });
    expect(getByText('Completada con éxito')).toBeTruthy();
    expect(getByText('Verificado en BD')).toBeTruthy();

    fireEvent.press(getByText('Cotización con repuestos'));
    expect(onAbrirHilo).toHaveBeenCalledWith(7);
    expect(onCerrar).toHaveBeenCalled();
  });
});
