import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { AlertasProactivasBar } from '@/components/agente-taller/AlertasProactivasBar';
import { BotonAgente } from '@/components/agente-taller/BotonAgente';
import type { AlertaProactivaItem } from '@/services/agenteIaService';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return new Proxy({}, { get: () => View });
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockView = ({ children, ...props }: any) => React.createElement(View, props, children);
  return {
    __esModule: true,
    default: { View: MockView },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => true,
    useSharedValue: (v: number) => ({ value: v }),
    withSpring: (v: number) => v,
  };
});

jest.mock('@/design-system/motion/AnimatedPressable', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { AnimatedPressable: ({ children, ...props }: any) => React.createElement(View, props, children) };
});

jest.mock('@/utils/haptics', () => ({
  haptics: {
    seleccion: jest.fn(),
    ligero: jest.fn(),
    medio: jest.fn(),
    exito: jest.fn(),
  },
}));

const mockUseAgenteTaller = jest.fn();
jest.mock('@/context/AgenteTallerContext', () => ({
  useAgenteTaller: () => mockUseAgenteTaller(),
}));

const ALERTAS_MOCK: AlertaProactivaItem[] = [
  {
    id: 'compat:hyundai_kia_subcompacto:kia_rio',
    categoria: 'repuestos_compartidos',
    prioridad: 'alta',
    titulo: 'Repuestos compartidos: Kia Rio ↔ Hyundai Accent',
    resumen: 'Atendiste 4 casos de Kia Rio. Comparte repuestos de mantención, frenos y embrague con Hyundai Accent.',
    fundamento: 'Basado en 4 registros reales de Kia Rio (Plataforma PB / GB).',
    modelos_compatibles: ['Hyundai Accent', 'Hyundai i20'],
    sistemas_compartidos: ['Mantención', 'Frenos', 'Embrague'],
    accion_sugerida: {
      etiqueta: 'Publicar oferta compartida',
      prompt: 'Propón publicar mis servicios activos de Kia Rio también para Hyundai Accent.',
    },
  },
  {
    id: 'seguimiento:cotizaciones_48h:2',
    categoria: 'seguimiento',
    prioridad: 'alta',
    titulo: '2 cotizaciones sin seguimiento hace más de 48h',
    resumen: 'Tienes 2 cotizaciones abiertas por $320.000.',
    fundamento: 'Basado en 2 cotizaciones abiertas sin respuesta.',
    modelos_compatibles: [],
    accion_sugerida: {
      etiqueta: 'Hacer seguimiento',
      prompt: 'Revisa las cotizaciones sin seguimiento hace más de 48h.',
    },
  },
];

describe('AlertasProactivasBar', () => {
  it('renderiza categoría, fundamento real y chips de modelos compatibles', async () => {
    const onAccion = jest.fn();
    const onDescartar = jest.fn();

    const { getByText } = await render(
      <AlertasProactivasBar
        alertas={ALERTAS_MOCK}
        oscuro
        onAccion={onAccion}
        onDescartar={onDescartar}
      />,
    );

    expect(getByText('Sugerencias del taller')).toBeTruthy();
    expect(getByText('Repuestos compartidos')).toBeTruthy();
    expect(getByText('Repuestos compartidos: Kia Rio ↔ Hyundai Accent')).toBeTruthy();
    expect(getByText(/Basado en 4 registros reales de Kia Rio/)).toBeTruthy();
    expect(getByText('Hyundai Accent')).toBeTruthy();
    expect(getByText('Hyundai i20')).toBeTruthy();
  });

  it('dispara el prompt accionable en 1 toque y descarta por botón explícito', async () => {
    const onAccion = jest.fn();
    const onDescartar = jest.fn();

    const { getByTestId } = await render(
      <AlertasProactivasBar
        alertas={ALERTAS_MOCK}
        oscuro
        onAccion={onAccion}
        onDescartar={onDescartar}
      />,
    );

    await fireEvent.press(getByTestId('accion-alerta-compat:hyundai_kia_subcompacto:kia_rio'));
    expect(onAccion).toHaveBeenCalledWith(
      'Propón publicar mis servicios activos de Kia Rio también para Hyundai Accent.',
    );

    await fireEvent.press(getByTestId('descartar-alerta-compat:hyundai_kia_subcompacto:kia_rio'));
    expect(onDescartar).toHaveBeenCalledWith('compat:hyundai_kia_subcompacto:kia_rio');
  });
});

describe('BotonAgente badge proactivo', () => {
  it('muestra badge numérico cuando hay alertas activas y lo oculta cuando es 0', async () => {
    mockUseAgenteTaller.mockReturnValue({
      disponible: true,
      abrir: jest.fn(),
      alertasCount: 3,
    });
    const r = await render(<BotonAgente />);
    expect(r.getByText('3')).toBeTruthy();
    expect(r.getByTestId('boton-agente-badge')).toBeTruthy();

    mockUseAgenteTaller.mockReturnValue({
      disponible: true,
      abrir: jest.fn(),
      alertasCount: 0,
    });
    await r.rerender(<BotonAgente />);
    expect(r.queryByTestId('boton-agente-badge')).toBeNull();
  });
});
