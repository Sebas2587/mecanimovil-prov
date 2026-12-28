import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TextoEnriquecido } from '@/components/agente-taller/TextoEnriquecido';
import { BloquesUiAgente } from '@/components/agente-taller/BloquesUiAgente';
import { HistorialAgenteModal } from '@/components/agente-taller/HistorialAgenteModal';
import agenteIaService from '@/services/agenteIaService';
import type { BloqueOrquestacion, BloqueUi, ComprobanteAccion } from '@/utils/agenteTaller/tipos';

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
    listarAprendizajesDueno: jest.fn(),
    eliminarAprendizajeDueno: jest.fn(),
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
    (agenteIaService.listarAprendizajesDueno as jest.Mock).mockResolvedValueOnce([
      {
        id: 55,
        nombre: 'Cotización con repuestos desde patente (GetAPI + Cotizador)',
        intencion_clave: 'cotizacion_patente_con_repuestos',
        descripcion: 'Cotizar cambio de kit de embrague FLPJ29',
        agentes_usados: ['captura', 'cotizaciones'],
        herramientas_usadas: ['consultar_patente_vehiculo', 'cotizar_servicio_con_repuestos'],
        veces_usado: 2,
        exitoso: true,
        actualizado_en: '2026-12-28T05:00:00Z',
      },
    ]);
    (agenteIaService.eliminarAprendizajeDueno as jest.Mock).mockResolvedValueOnce(undefined);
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
    await fireEvent.press(getByText('Servicios y cotizaciones'));
    expect(onAbrirHilo).toHaveBeenCalledWith(7);

    await fireEvent.press(getByText(/Acciones \(/));
    await waitFor(() => expect(getByText('Cotización #42 eliminada')).toBeTruthy());
    expect(getByText('Verificado en BD')).toBeTruthy();
  });
});

describe('BloquesUiAgente (multi-agente: vehículo, cotización desglosada y traza colapsable)', () => {
  it('renderiza vehiculo_resuelto, cotizacion_desglose y expande la traza de orquestacion', async () => {
    const bloques: BloqueUi[] = [
      {
        tipo: 'vehiculo_resuelto',
        titulo: 'Vehículo identificado · FLPJ29',
        patente: 'FLPJ29',
        marca: 'Hyundai',
        modelo: 'Accent',
        anio: '2018',
        cilindraje: '1.6',
        tipo_motor: 'bencina',
        fuente: 'GetAPI Chile',
      },
      {
        tipo: 'cotizacion_desglose',
        titulo: 'Cotización · Cambio de kit de embrague',
        cliente: 'Sebastián',
        telefono: '+56975318303',
        vehiculo: 'Hyundai Accent 2018',
        patente: 'FLPJ29',
        servicio: 'Cambio de kit de embrague',
        mano_obra_clp: 120000,
        mano_obra_fmt: '$120.000',
        repuestos: [
          {
            nombre: 'Kit de Embrague Valeo Hyundai Accent 1.6',
            cantidad: 1,
            precio_unitario_clp: 180000,
            precio_fmt: '$180.000',
            tienda: 'Autoplanet',
            url: 'https://www.autoplanet.cl/producto/kit-embrague-accent-16',
          },
        ],
        costo_repuestos_clp: 180000,
        costo_repuestos_fmt: '$180.000',
        subtotal_neto_clp: 300000,
        subtotal_neto_fmt: '$300.000',
        iva_clp: 57000,
        iva_fmt: '$57.000',
        total_clp: 357000,
        total_fmt: '$357.000',
      },
    ];
    const orquestacion: BloqueOrquestacion = {
      tipo: 'orquestacion',
      titulo: 'Orquestación multi-agente',
      intencion: 'cotizacion_con_repuestos',
      fases_completadas: ['1', '2', '3', '4', '5', '6'],
      agentes: [
        { id: 'captura', nombre: 'Agente de Captura y Desglose', estado: 'hecho', resumen: 'Patente FLPJ29: Hyundai Accent 2018' },
        { id: 'cotizaciones', nombre: 'Agente de Cotizaciones', estado: 'hecho', resumen: 'Calculó cotización ($357.000)' },
      ],
      evaluador: { aprobado: true, ciclos: 1, observaciones: [] },
      aprendizaje: { guardado: true, id: 1, nombre: 'Cotización con repuestos desde patente', veces_usado: 1 },
    };

    const { getByText, getAllByText, getByLabelText, queryByText } = await render(
      <BloquesUiAgente bloques={bloques} orquestacion={orquestacion} oscuro />,
    );
    expect(getByText('Vehículo identificado · FLPJ29')).toBeTruthy();
    expect(getByText('Hyundai Accent 2018')).toBeTruthy();
    expect(getByText('GetAPI Chile')).toBeTruthy();
    expect(getByText('Kit de Embrague Valeo Hyundai Accent 1.6')).toBeTruthy();
    expect(getByText('Autoplanet')).toBeTruthy();
    expect(getAllByText('$357.000').length).toBeGreaterThanOrEqual(1);

    // Traza colapsada inicialmente
    expect(getByText('Captura · Cotizaciones')).toBeTruthy();
    expect(queryByText('Fases: 6/6 completadas · Crítico: 1 ciclo(s)')).toBeNull();

    // Al tocar se expande
    await fireEvent.press(getByLabelText('Ver traza de agentes especializados'));
    expect(getByText('Fases: 6/6 completadas · Crítico: 1 ciclo(s)')).toBeTruthy();
    expect(getByText('Aprendido: Cotización con repuestos desde patente')).toBeTruthy();
  });
});

describe('HistorialAgenteModal (pestaña Aprendizajes)', () => {
  it('muestra los procedimientos aprendidos y permite eliminar uno', async () => {
    (agenteIaService.listarHilosDueno as jest.Mock).mockResolvedValueOnce([]);
    (agenteIaService.listarAccionesDueno as jest.Mock).mockResolvedValueOnce([]);
    (agenteIaService.listarAprendizajesDueno as jest.Mock).mockResolvedValueOnce([
      {
        id: 88,
        nombre: 'Cotización desde patente (GetAPI)',
        intencion_clave: 'cotizacion_patente_con_repuestos',
        agentes_usados: ['captura', 'cotizaciones'],
        herramientas_usadas: ['consultar_patente_vehiculo', 'cotizar_servicio_con_repuestos'],
        veces_usado: 4,
        exitoso: true,
        actualizado_en: '2026-12-28T05:00:00Z',
      },
    ]);
    (agenteIaService.eliminarAprendizajeDueno as jest.Mock).mockResolvedValueOnce(undefined);

    const { getByText, getByLabelText, queryByText } = await render(
      <HistorialAgenteModal
        visible
        oscuro={false}
        onCerrar={jest.fn()}
        onAbrirHilo={jest.fn()}
        onNuevaConversacion={jest.fn()}
      />,
    );

    await waitFor(() => expect(getByText(/Aprendizajes \(1\)/)).toBeTruthy());
    await fireEvent.press(getByText(/Aprendizajes \(1\)/));
    await waitFor(() => expect(getByText('Cotización desde patente (GetAPI)')).toBeTruthy());
    expect(getByText(/Usado 4 veces/)).toBeTruthy();

    await fireEvent.press(getByLabelText('Eliminar aprendizaje Cotización desde patente (GetAPI)'));
    await waitFor(() => expect(agenteIaService.eliminarAprendizajeDueno).toHaveBeenCalledWith(88));
    await waitFor(() => expect(queryByText('Cotización desde patente (GetAPI)')).toBeNull());
  });
});
