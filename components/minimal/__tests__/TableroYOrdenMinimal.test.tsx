import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CitaAgendaPersonal } from '@/services/agendaProveedorService';
import {
  construirTableroTaller,
  etapaDeCita,
  filtrarTableroTaller,
  fuenteDesgloseDesdeCita,
} from '@/utils/tableroTallerMinimal';
import { OrdenServicioMinimal } from '@/components/minimal/OrdenServicioMinimal';
import { desglosePrecioCotizacion } from '@/utils/desgloseCotizacionMinimal';

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    FadeIn: { duration: () => undefined },
    Easing: { out: () => undefined, cubic: undefined },
    useReducedMotion: () => true,
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    withTiming: (v: unknown) => v,
  };
});
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));

const mockGetInstance = jest.fn();
jest.mock('@/services/checklistService', () => ({
  checklistService: {
    getInstance: (...args: unknown[]) => mockGetInstance(...args),
  },
}));

const mockRegistrarCobro = jest.fn();
const mockConsultarCaja = jest.fn();
jest.mock('@/services/cajaTallerService', () => ({
  registrarCobro: (...args: unknown[]) => mockRegistrarCobro(...args),
  consultarCaja: (...args: unknown[]) => mockConsultarCaja(...args),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ esMecanicoEquipo: false, usuario: { id: 1 }, estadoProveedor: { proveedor_id: 1 } }),
}));

let mockVerMontos = true;
jest.mock('@/hooks/useVerMontos', () => ({ useVerMontos: () => mockVerMontos }));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function cita(parcial: Partial<CitaAgendaPersonal> = {}): CitaAgendaPersonal {
  return {
    id: 320,
    fecha_servicio: '2026-12-29',
    hora_servicio: '10:00:00',
    duracion_minutos: 60,
    tipo_servicio: 'taller',
    estado: 'activa',
    fecha_creacion: '2026-12-29T14:00:00Z',
    fecha_actualizacion: '2026-12-29T14:15:00Z',
    origen: 'personal',
    etiqueta: 'Taller',
    editable: true,
    tiene_checklist: true,
    checklist_id: 50,
    checklist_estado: 'EN_PROGRESO',
    checklist_minutos_transcurridos: 42,
    numero_publico: '320',
    detalle: {
      cliente_nombre: 'Camila Rojas',
      cliente_telefono: '+56912345678',
      vehiculo_marca: 'Mazda',
      vehiculo_modelo: '3',
      vehiculo_anio: 2018,
      vehiculo_patente: 'BBCD21',
      servicio_nombre: 'Cambio de aceite y pastillas',
    },
    resumen_economico: {
      fuente: 'cotizacion',
      servicio_nombre: 'Cambio de aceite y pastillas',
      mano_obra_clp: 55000,
      costo_repuestos_clp: 80900,
      total_clp: 135900,
      neto_clp: 114202,
      iva_clp: 21698,
      precios_iva_incluido: true,
      servicios_lineas: [
        { nombre: 'Cambio de aceite', monto_clp: 20000 },
        { nombre: 'Pastillas delanteras', monto_clp: 35000 },
      ],
      repuestos: [
        { nombre: 'Aceite 5W-30', cantidad: 1, precio_unitario_clp: 34000, subtotal_clp: 34000 },
        { nombre: 'Filtro de aceite', cantidad: 1, precio_unitario_clp: 8000, subtotal_clp: 8000 },
        { nombre: 'Pastillas delanteras', cantidad: 1, precio_unitario_clp: 38900, subtotal_clp: 38900 },
      ],
    },
    ...parcial,
  };
}

beforeEach(() => {
  mockVerMontos = true;
  mockGetInstance.mockResolvedValue({ success: false });
  mockRegistrarCobro.mockReset();
  mockRegistrarCobro.mockReset();
  mockRegistrarCobro.mockResolvedValue({ id: 'mov-1', ancla_tipo: 'cita', ancla_id: '321' });
  mockConsultarCaja.mockReset();
  mockConsultarCaja.mockResolvedValue({
    casos: { results: [{ ancla_tipo: 'cita', ancla_id: '321', saldo_clp: 80900, saldo_conocido: true, estado_pago: 'parcial', monto_exigible_clp: 130900, exigible_conocido: true, neto_acumulado_clp: 50000 }] },
    movimientos: { results: [{ id: 'm1', ancla_tipo: 'cita', ancla_id: '321', tipo: 'entrada', monto_clp: 50000, fecha_local: '2026-12-28', motivo: 'Abono' }] },
  });
});

describe('tableroTallerMinimal', () => {
  it('clasifica citas en las 4 etapas: recibido, en_trabajo, esperando y listo', () => {
    const citas = [
      cita({ id: 1, checklist_estado: 'PENDIENTE', tiene_checklist: false }),
      cita({ id: 2, checklist_estado: 'EN_PROGRESO' }),
      cita({ id: 3, checklist_estado: 'EN_PROGRESO', cotizacion_adicional_pendiente_id: 99 }),
      cita({ id: 4, checklist_estado: 'COMPLETADO' }),
      cita({ id: 5, estado: 'cancelada' }),
    ];
    const grupos = construirTableroTaller(citas, new Date('2026-12-29T15:00:00Z'));
    expect(grupos.map((g) => [g.etapa, g.items.length])).toEqual([
      ['recibido', 1],
      ['en_trabajo', 1],
      ['esperando', 1],
      ['listo', 1],
    ]);
    expect(etapaDeCita(citas[2]).motivoEspera).toBe('Aprobación');
  });

  it('filtra por patente, vehículo o cliente', () => {
    const grupos = construirTableroTaller([cita({ id: 1 })], new Date('2026-12-29T15:00:00Z'));
    expect(filtrarTableroTaller(grupos, 'bbcd').flatMap((g) => g.items)).toHaveLength(1);
    expect(filtrarTableroTaller(grupos, 'zzzz').flatMap((g) => g.items)).toHaveLength(0);
  });

  it('adapta resumen_economico a fuenteDesglose compatible con DesgloseCotizacionMinimal', () => {
    const fuente = fuenteDesgloseDesdeCita(cita());
    expect(fuente).not.toBeNull();
    const d = desglosePrecioCotizacion(fuente!);
    expect(d.subtotal).toBe(135900);
    expect(d.total).toBe(135900);
    expect((d.neto || 0) + (d.iva || 0)).toBe(135900);
  });
});

describe('OrdenServicioMinimal', () => {
  const baseProps = (c: CitaAgendaPersonal) => ({
    cita: c,
    cobroCita: {
      cobro: 'por_cobrar' as const,
      etiqueta: 'Por cobrar' as const,
      tono: 'warning' as const,
      detalle: '',
      etiquetaMonto: 'Por cobrar' as const,
      aclaracion: '',
    },
    procesando: false,
    iniciandoChecklist: false,
    horarioPorConfirmar: false,
    puedeIniciarServicio: false,
    puedeContinuarChecklist: true,
    checklistPendienteSupervisor: false,
    checklistPendienteFirmaCliente: false,
    puedeFirmarSupervisor: false,
    permitirAgregarHallazgo: true,
    permitirEditarCita: true,
    puedeCancelarCita: true,
    permitirEliminarCita: false,
    onVolver: jest.fn(),
    onIniciarServicio: jest.fn(),
    onContinuarChecklist: jest.fn(),
    onFirmarSupervisor: jest.fn(),
    onCompletar: jest.fn(),
    onConfirmarHorario: jest.fn(),
    onCancelar: jest.fn(),
    onEliminar: jest.fn(),
    onAsignarTecnico: jest.fn(),
    onEditarCliente: jest.fn(),
    onVerResumenTrabajo: jest.fn(),
    onReportarExtra: jest.fn(),
    onAbrirVistaClasica: jest.fn(),
    onCobroRegistrado: jest.fn(),
  });

  it('muestra En trabajo con checklist, fotos, reportar extra y CTA', async () => {
    const props = baseProps(cita());
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <OrdenServicioMinimal {...props} />
      </SafeAreaProvider>,
    );
    expect(getByTestId('orden-minimal-estado-titulo').props.children).toBe('En trabajo');
    expect(getByTestId('orden-minimal-checklist-card')).toBeTruthy();
    expect(getByTestId('orden-minimal-agregar-foto')).toBeTruthy();
    expect(getByTestId('orden-minimal-reportar-extra')).toBeTruthy();
    expect(getByText('Cambio de aceite')).toBeTruthy();
  });

  it('en Auto listo muestra aviso WhatsApp sin afirmar envío y abre el flujo de cobro de la caja con el saldo real', async () => {
    const props = baseProps(cita({ id: 321, numero_publico: '321', checklist_estado: 'COMPLETADO' }));
    const { getByTestId, queryByText, findByTestId } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <OrdenServicioMinimal {...props} />
      </SafeAreaProvider>,
    );
    expect(getByTestId('orden-minimal-estado-titulo').props.children).toBe('Auto listo');
    expect(getByTestId('orden-minimal-aviso-whatsapp')).toBeTruthy();
    expect(queryByText('Enviado')).toBeNull();
    expect(queryByText('Cliente avisado · toca para reenviar')).toBeNull();
    expect(getByTestId('orden-minimal-desglose-total').props.children).toBe('$135.900');
    const cta = await findByTestId('orden-minimal-cta-cobrar');
    await waitFor(() => expect(getByTestId('orden-minimal-cta-cobrar')).toHaveTextContent('Cobrar $80.900'));
    await fireEvent.press(cta);
    expect(await findByTestId('orden-minimal-cobro-sheet')).toBeTruthy();
    await waitFor(() => expect(getByTestId('orden-minimal-cobro-monto').props.value).toBe('$80.900'));
    expect(getByTestId('orden-minimal-confirmar-cobro')).toHaveTextContent('Confirmar cobro $80.900');
    expect(getByTestId('orden-minimal-abrir-caja')).toHaveTextContent('Más opciones');
    await fireEvent.press(getByTestId('orden-minimal-abrir-caja'));
    // Abre el formulario existente de la caja; abrirlo no registra nada.
    expect(await findByTestId('orden-minimal-cobro-sheet').catch(() => null)).toBeNull();
    expect(mockRegistrarCobro).not.toHaveBeenCalled();
  });

  it('respeta useVerMontos ocultando desglose y cobro al mecánico sin finanzas', async () => {
    mockVerMontos = false;
    const props = baseProps(cita({ id: 321, checklist_estado: 'COMPLETADO' }));
    const { queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <OrdenServicioMinimal {...props} />
      </SafeAreaProvider>,
    );
    expect(queryByTestId('orden-minimal-desglose')).toBeNull();
    expect(queryByTestId('orden-minimal-cta-cobrar')).toBeNull();
  });
});
