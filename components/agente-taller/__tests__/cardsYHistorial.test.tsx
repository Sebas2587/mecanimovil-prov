import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TextoEnriquecido } from '@/components/agente-taller/TextoEnriquecido';
import { BloquesUiAgente } from '@/components/agente-taller/BloquesUiAgente';
import { HistorialAgenteModal } from '@/components/agente-taller/HistorialAgenteModal';
import agenteIaService from '@/services/agenteIaService';
import type { BloqueUi, ComprobanteAccion } from '@/utils/agenteTaller/tipos';

jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  return new Proxy({}, { get: () => View });
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/services/agenteIaService', () => ({
  __esModule: true,
  default: {
    listarHilosDueno: jest.fn(),
    listarAccionesDueno: jest.fn(),
  },
}));

describe('TextoEnriquecido (cero Markdown crudo)', () => {
  it('renderiza encabezados, negritas, listas y separadores sin mostrar símbolos Markdown crudos', async () => {
    const raw = [
      '---',
      '### Detalle de servicios activos',
      '**Mantención**',
      '*   **Cambio aceite motor y filtro Gasolina**',
      '    *   Precio: $100.555',
    ].join('\n');

    const { queryByText, getByText } = await render(<TextoEnriquecido texto={raw} oscuro />);
    expect(getByText('Detalle de servicios activos')).toBeTruthy();
    expect(getByText('Mantención')).toBeTruthy();
    expect(getByText('Cambio aceite motor y filtro Gasolina')).toBeTruthy();
    expect(queryByText(/###/)).toBeNull();
    expect(queryByText(/\*\*/)).toBeNull();
    expect(queryByText(/^---$/)).toBeNull();
  });
});

describe('BloquesUiAgente (cards estructuradas y comprobante verificado)', () => {
  it('renderiza servicios agrupados por categoría y comprobante verde Verificado en BD', async () => {
    const bloques: BloqueUi[] = [
      {
        tipo: 'servicios_agrupados',
        titulo: 'Servicios del taller',
        total: 2,
        activos: 2,
        pausados: 0,
        categorias: [
          {
            nombre: 'Mantención',
            cantidad: 1,
            items: [
              {
                id: 1,
                nombre: 'Cambio aceite motor y filtro Gasolina',
                estado: 'En línea',
                activo: true,
                precio_clp: '$100.555',
                mano_obra_clp: '$40.000',
                marcas_modelos: 'Volkswagen, Kia · Todos los modelos',
              },
            ],
          },
          {
            nombre: 'Frenos',
            cantidad: 1,
            items: [
              {
                id: 2,
                nombre: 'Cambio líquido de frenos',
                estado: 'En línea',
                activo: true,
                precio_clp: '$39.270',
                marcas_modelos: 'Fiat, Volkswagen · Todos los modelos',
              },
            ],
          },
        ],
      },
    ];
    const comprobante: ComprobanteAccion = {
      tipo: 'comprobante',
      id: 99,
      tipo_accion: 'eliminar',
      entidad: 'cotizacion',
      entidad_id: '42',
      titulo: 'Cotización #42 eliminada',
      resumen: 'Eliminé la cotización #42 de la base de datos del taller.',
      verificado_en_bd: true,
      evidencia: 'Confirmado en BD: CotizacionCanal id=42 ya no existe.',
      cambios: [{ campo: 'Estado', antes: 'borrador', despues: 'eliminada' }],
      creado_en: '2026-12-28T05:00:00Z',
    };

    const { getByText } = await render(
      <BloquesUiAgente bloques={bloques} comprobante={comprobante} oscuro />,
    );
    expect(getByText('Servicios del taller')).toBeTruthy();
    expect(getByText('MANTENCIÓN')).toBeTruthy();
    expect(getByText('Cambio aceite motor y filtro Gasolina')).toBeTruthy();
    expect(getByText('$100.555')).toBeTruthy();
    expect(getByText('FRENOS')).toBeTruthy();
    expect(getByText('Verificado en BD')).toBeTruthy();
    expect(getByText('Cotización #42 eliminada')).toBeTruthy();
    expect(getByText('Confirmado en BD: CotizacionCanal id=42 ya no existe.')).toBeTruthy();
  });
});

describe('HistorialAgenteModal (conversaciones y bitácora de acciones en BD)', () => {
  it('muestra conversaciones anteriores, abre una y muestra pestaña de acciones en BD', async () => {
    (agenteIaService.listarHilosDueno as jest.Mock).mockResolvedValueOnce([
      {
        id: 7,
        titulo: 'Servicios y cotizaciones',
        actualizado_en: '2026-12-28T05:00:00Z',
        cantidad_mensajes: 4,
        cantidad_acciones: 1,
        ultimo_extracto: 'Cotización #42 eliminada',
      },
    ]);
    (agenteIaService.listarAccionesDueno as jest.Mock).mockResolvedValueOnce([
      {
        id: 10,
        tipo_accion: 'eliminar',
        entidad: 'cotizacion',
        entidad_id: '42',
        titulo: 'Cotización #42 eliminada',
        resumen: 'Eliminé la cotización #42.',
        verificado_en_bd: true,
        evidencia_verificacion: 'Confirmado en BD: CotizacionCanal id=42 ya no existe.',
        creado_en: '2026-12-28T05:00:00Z',
      },
    ]);

    const onAbrirHilo = jest.fn();
    const onNueva = jest.fn();
    const onCerrar = jest.fn();

    const { getByText } = await render(
      <HistorialAgenteModal
        visible
        oscuro
        onCerrar={onCerrar}
        onAbrirHilo={onAbrirHilo}
        onNuevaConversacion={onNueva}
      />,
    );

    await waitFor(() => expect(getByText('Servicios y cotizaciones')).toBeTruthy());
    fireEvent.press(getByText('Servicios y cotizaciones'));
    expect(onAbrirHilo).toHaveBeenCalledWith(7);

    fireEvent.press(getByText(/Acciones en BD/));
    await waitFor(() => expect(getByText('Cotización #42 eliminada')).toBeTruthy());
    expect(getByText('Verificado en BD')).toBeTruthy();
  });
});
