import React from 'react';
import { StyleSheet } from 'react-native';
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

  it('muestra solo una línea con la etapa actual y la actualiza en vivo, incluido un reintento', async () => {
    const turnoVivo: Turno = {
      id: 't-vivo',
      pedido: '¿Qué servicios tengo configurados?',
      progresoVivo: {
        run_id: 'run-vivo-1',
        estado: 'en_curso',
        fase_actual: 'Revisando ofertas y servicios configurados del taller',
        agente_activo: 'Agente de Taller',
        iteracion_actual: 2,
        max_iteraciones: 6,
        reintentos: 1,
        porcentaje: 58,
        pasos: [
          { id: 's1', texto: 'Analizando tu solicitud', estado: 'hecho' },
          { id: 's2', texto: 'Revisando ofertas y servicios configurados del taller', estado: 'ahora' },
        ],
      },
    };

    const vista = await render(<TurnoVista turno={turnoVivo} activo onElegir={jest.fn()} />);
    const linea = vista.getByTestId('agente-razonamiento-vivo');

    expect(vista.getByText('Revisando tu catálogo…').props.numberOfLines).toBe(1);
    expect(vista.queryByText('Plan de ejecución')).toBeNull();
    expect(vista.queryByTestId('agente-plan-pasos')).toBeNull();
    expect(vista.queryByText('Agente de Taller')).toBeNull();
    expect(vista.queryByText(/Iteración|Reintentos|%/)).toBeNull();
    expect(vista.queryByText('Revisando tu solicitud')).toBeNull();
    expect(linea).toBeTruthy();

    await vista.rerender(
      <TurnoVista
        turno={{
          ...turnoVivo,
          progresoVivo: {
            ...turnoVivo.progresoVivo!,
            fase_actual: 'Reintentando (1): buscar_precios_mercado: error temporal',
          },
        }}
        activo
        onElegir={jest.fn()}
      />,
    );
    expect(vista.getByText('Reintentando la búsqueda…')).toBeTruthy();
    expect(vista.queryByText(/buscar_precios_mercado/)).toBeNull();
  });

  it('al terminar muestra un resumen colapsado y expandible, la respuesta y el chip Verificado en BD', async () => {
    const turnoOk: Turno = {
      id: 't-ok',
      pedido: 'Confirma el servicio',
      respuesta: {
        titulo: 'Servicio creado',
        texto: 'El servicio quedó publicado en tu catálogo.',
        pasosRazonamiento: [
          { id: 'inicio', texto: 'Analizando tu solicitud', estado: 'hecho' },
          { id: 'iter_1', texto: 'Ejecutando paso 1 del plan', estado: 'hecho' },
          { id: 'guardar_bd', texto: 'Guardando y verificando en base de datos', estado: 'hecho' },
        ],
        tarea: {
          id: 10,
          run_id: 'run-ok-1',
          estado: 'completada',
          estado_etiqueta: 'Completada con éxito',
          titulo: 'Creación de servicio',
          verificado_en_bd: true,
          evidencia_verificacion: 'OfertaServicio #42 verificada',
          duracion_segundos: 12,
        },
      },
    };

    const vista = await render(<TurnoVista turno={turnoOk} activo onElegir={jest.fn()} />);

    expect(vista.getByText('Trabajó 12 s · 2 pasos')).toBeTruthy();
    expect(vista.queryByText('Revisando tu solicitud')).toBeNull();
    expect(vista.getByText('El servicio quedó publicado en tu catálogo.')).toBeTruthy();
    expect(vista.getByText('Verificado en BD')).toBeTruthy();
    expect(vista.queryByText('Completada con éxito')).toBeNull();

    await fireEvent.press(vista.getByLabelText('Trabajó 12 s · 2 pasos'));
    expect(vista.getByText('Revisando tu solicitud')).toBeTruthy();
    expect(vista.getByText('Guardando los cambios en la base de datos')).toBeTruthy();

    await fireEvent.press(vista.getByLabelText('Trabajó 12 s · 2 pasos'));
    expect(vista.queryByText('Revisando tu solicitud')).toBeNull();
  });

  it('muestra una línea discreta cuando la tarea quedó parcial', async () => {
    const vista = await render(
      <TurnoVista
        turno={{
          id: 't-parcial',
          pedido: 'Revisa la caja',
          respuesta: {
            texto: 'Consulté la caja del mes.',
            duracionMs: 3000,
            tarea: {
              run_id: 'run-parcial',
              estado: 'parcial',
              estado_etiqueta: 'Completada parcialmente',
              titulo: 'Caja',
              motivo_cierre: 'No pude consultar a un proveedor.',
            },
          },
        }}
        activo
        onElegir={jest.fn()}
      />,
    );
    const aviso = vista.getByTestId('agente-estado-tarea-parcial');
    expect(StyleSheet.flatten(aviso.props.style).color).toBe('#e6a817');
    expect(vista.getByText('Completada parcialmente: No pude consultar a un proveedor.')).toBeTruthy();
  });

  it('muestra el motivo del fallo en una línea y un único botón Reintentar funcional', async () => {
    const onElegir = jest.fn();
    const turnoErr: Turno = {
      id: 't-err',
      pedido: 'Consulta la patente ABCD12',
      respuesta: {
        texto: 'No pude consultar la patente ahora.',
        opciones: [{ etiqueta: 'Reintentar', envia: 'Consulta la patente ABCD12' }],
        tarea: {
          id: 11,
          run_id: 'run-err-1',
          estado: 'fallida',
          estado_etiqueta: 'Falló',
          titulo: 'Consulta de patente',
          motivo_cierre: 'El servicio de patentes no respondió.',
        },
      },
    };

    const vista = await render(
      <TurnoVista turno={turnoErr} activo onElegir={onElegir} />,
    );

    expect(vista.getByTestId('agente-estado-tarea-fallida')).toBeTruthy();
    const motivo = vista.getByText('Falló: El servicio de patentes no respondió.');
    expect(StyleSheet.flatten(motivo.props.style).color).toBe('#d93049');
    expect(vista.getAllByText('Reintentar')).toHaveLength(1);
    const boton = vista.getByLabelText('Reintentar');
    expect(StyleSheet.flatten(boton.props.style).minHeight).toBeGreaterThanOrEqual(44);

    await fireEvent.press(boton);
    expect(onElegir).toHaveBeenCalledWith('Consulta la patente ABCD12');
  });

  it('mantiene las preguntas con chips cuando la tarea espera respuesta', async () => {
    const onElegir = jest.fn();
    const turnoEspera: Turno = {
      id: 't-wait',
      pedido: 'Quiero crear un servicio',
      respuesta: {
        titulo: 'Faltan datos para crear el servicio',
        texto: 'Antes de continuar con esta tarea, necesito confirmar estos datos:',
        bloquesUi: [{
          tipo: 'preguntas_aclaratorias',
          titulo: 'Faltan datos para crear el servicio',
          preguntas: [{
            id: 'nombre_servicio',
            pregunta: '¿Cómo se llama el servicio que quieres crear?',
            opciones: [{ etiqueta: 'Cambio de aceite y filtro', envia: 'Crear servicio Cambio de aceite y filtro' }],
          }],
        }],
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

    const { getByText, getAllByText, queryByText } = await render(
      <TurnoVista turno={turnoEspera} activo onElegir={onElegir} />,
    );

    expect(getByText('1. ¿Cómo se llama el servicio que quieres crear?')).toBeTruthy();
    expect(getAllByText('Faltan datos para crear el servicio')).toHaveLength(1);
    expect(queryByText('Esperando tu respuesta')).toBeNull();
    await fireEvent.press(getByText('Cambio de aceite y filtro'));
    expect(onElegir).toHaveBeenCalledWith('Crear servicio Cambio de aceite y filtro');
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
