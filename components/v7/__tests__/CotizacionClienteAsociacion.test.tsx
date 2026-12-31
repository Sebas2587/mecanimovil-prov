import React from 'react';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CotizacionPublicaV7 from '@/app/cotizacion/[token]';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ token: 'tok-prueba' }),
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@/components/minimal/fuente', () => ({ useFuenteMinimal: () => false }));
jest.mock('@/utils/publicApiBase', () => ({ publicApiBase: () => 'https://example.test/api' }));
jest.mock('@/components/v7/HojaArrastrable', () => {
  const { View } = require('react-native');
  return {
    HojaArrastrable: ({ visible, children }: { visible: boolean; children: React.ReactNode }) =>
      visible ? <View>{children}</View> : null,
  };
});

const servicios = [
  { id: 'mo-1', nombre: 'Cambio de aceite', monto_clp: 20000 },
  { id: 'mo-2', nombre: 'Cambio de pastillas delanteras', monto_clp: 35000 },
];
const repuestos = [
  { id: 'r1', nombre: 'Aceite sintético 5W-30', cantidad: 1, precio_unitario_clp: 34000, servicio_linea_id: 'mo-1' },
  { id: 'r2', nombre: 'Filtro de aceite', cantidad: 1, precio_unitario_clp: 8000, servicio_linea_id: 'mo-1' },
  { id: 'r3', nombre: 'Pastillas delanteras', cantidad: 1, precio_unitario_clp: 38900, servicio_linea_id: 'mo-2' },
  { id: 'r5', nombre: 'Limpiaparabrisas', cantidad: 1, precio_unitario_clp: 10000, servicio_linea_id: null },
];

type Seleccion = { servicios_ids: string[]; repuestos_ids: string[] };
const doc = {
  estado: 'enviada', puede_responder: true, cliente_nombre: 'Camila Rojas',
  mano_obra_lineas: servicios, mano_obra_clp: 55000, repuestos,
  costo_repuestos_clp: 90900, total_clp: 145900, neto: 122605, iva: 23295,
};

describe('Vista del cliente: repuestos ligados a su servicio', () => {
  const original = global.fetch;
  let calculos: Seleccion[];
  let aceptaciones: Seleccion[];
  let corregir: boolean;

  const w = window as unknown as Record<string, unknown>;
  const previos: Record<string, unknown> = {};

  beforeEach(() => {
    calculos = [];
    const eventos = {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      history: { state: null, pushState: jest.fn(), back: jest.fn() },
    };
    for (const [k, v] of Object.entries(eventos)) {
      if (!(k in previos)) previos[k] = Object.getOwnPropertyDescriptor(w, k);
      Object.defineProperty(w, k, { configurable: true, writable: true, value: v });
    }
    aceptaciones = [];
    corregir = false;
    global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      let body: unknown = doc;
      if (u.endsWith('/calcular/')) {
        const sel = JSON.parse(String(init?.body)) as Seleccion;
        calculos.push(sel);
        const ids = corregir ? sel.repuestos_ids.filter((id) => id !== 'r2') : sel.repuestos_ids;
        const mo = servicios.filter((l) => sel.servicios_ids.includes(l.id)).reduce((a, l) => a + l.monto_clp, 0);
        const rep = repuestos.filter((r) => ids.includes(r.id)).reduce((a, r) => a + r.precio_unitario_clp, 0);
        const neto = Math.round((mo + rep) / 1.19);
        body = {
          calculo: { mano_obra_con_iva: mo, repuestos_con_iva: rep, descuento_con_iva: 0, total_con_iva: mo + rep, neto, iva: mo + rep - neto },
          servicios_ids: sel.servicios_ids,
          repuestos_ids: ids,
          repuestos_quitados: corregir ? [{ id: 'r2', nombre: 'Filtro de aceite', servicio_linea_id: 'mo-1' }] : [],
          aviso_repuestos: corregir ? 'Se quitaron repuestos de servicios no aprobados: Filtro de aceite.' : '',
        };
      } else if (u.endsWith('/aceptar/')) {
        aceptaciones.push(JSON.parse(String(init?.body)));
        body = { ...doc, estado: 'aceptada', puede_responder: false };
      }
      return { ok: true, status: 200, json: async () => body } as Response;
    }) as typeof fetch;
  });

  afterEach(() => { global.fetch = original; });

  afterAll(() => {
    for (const [k, d] of Object.entries(previos)) {
      if (d) Object.defineProperty(w, k, d as PropertyDescriptor);
      else delete w[k];
    }
  });

  const abrir = async () => {
    const ui = await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        <CotizacionPublicaV7 />
      </SafeAreaProvider>,
    );
    await waitFor(() => expect(ui.getByTestId('cliente-total')).toBeTruthy());
    return ui;
  };

  it('muestra cada repuesto bajo su servicio y los independientes aparte', async () => {
    const ui = await abrir();
    const aceite = within(ui.getByTestId('cliente-servicio-mo-1'));
    const pastillas = within(ui.getByTestId('cliente-servicio-mo-2'));
    expect(aceite.getByText('Aceite sintético 5W-30')).toBeTruthy();
    expect(aceite.getByText('Filtro de aceite')).toBeTruthy();
    expect(aceite.getByText('$62.000')).toBeTruthy();
    expect(pastillas.getByText('Pastillas delanteras')).toBeTruthy();
    expect(aceite.queryByText('Pastillas delanteras')).toBeNull();
    const independientes = within(ui.getByTestId('cliente-bloque-rep'));
    expect(independientes.getByText('Limpiaparabrisas')).toBeTruthy();
    expect(independientes.queryByText('Filtro de aceite')).toBeNull();
  });

  it('al desmarcar un servicio quita sus repuestos, recalcula y envía esa selección', async () => {
    const ui = await abrir();
    await fireEvent.press(ui.getByTestId('cliente-mo-mo-2'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$72.000'));
    expect(calculos[calculos.length - 1]).toEqual({ servicios_ids: ['mo-1'], repuestos_ids: ['r1', 'r2', 'r5'] });
    expect(ui.getByTestId('cliente-mo-mo-2').props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));

    await fireEvent.press(ui.getByTestId('cliente-rep-r3'));
    expect(calculos).toHaveLength(1);

    await fireEvent.press(ui.getByTestId('cotizacion-publica-aceptar'));
    await fireEvent.press(ui.getByTestId('cliente-confirmar-si'));
    await waitFor(() => expect(aceptaciones).toHaveLength(1));
    expect(aceptaciones[0]).toEqual({ servicios_ids: ['mo-1'], repuestos_ids: ['r1', 'r2', 'r5'] });
  });

  it('al volver a marcar el servicio recupera sus repuestos', async () => {
    const ui = await abrir();
    await fireEvent.press(ui.getByTestId('cliente-mo-mo-2'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$72.000'));
    await fireEvent.press(ui.getByTestId('cliente-mo-mo-2'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$145.900'));
    expect(calculos[calculos.length - 1].repuestos_ids.sort()).toEqual(['r1', 'r2', 'r3', 'r5']);
  });

  it('un repuesto sin servicio se selecciona por separado', async () => {
    const ui = await abrir();
    await fireEvent.press(ui.getByTestId('cliente-rep-r5'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$135.900'));
    expect(calculos[calculos.length - 1]).toEqual({ servicios_ids: ['mo-1', 'mo-2'], repuestos_ids: ['r1', 'r2', 'r3'] });

    await fireEvent.press(ui.getByTestId('cliente-mo-mo-1'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$73.900'));
    await fireEvent.press(ui.getByTestId('cliente-rep-r5'));
    await waitFor(() => expect(ui.getByTestId('cliente-total').props.children).toBe('$83.900'));
    expect(calculos[calculos.length - 1]).toEqual({ servicios_ids: ['mo-2'], repuestos_ids: ['r3', 'r5'] });
  });

  it('informa cuando el servidor quita repuestos', async () => {
    const ui = await abrir();
    corregir = true;
    await fireEvent.press(ui.getByTestId('cliente-mo-mo-2'));
    await waitFor(() => expect(ui.getByTestId('cliente-aviso')).toBeTruthy());
    expect(ui.getByText('Se quitaron repuestos de servicios no aprobados: Filtro de aceite.')).toBeTruthy();
    expect(ui.getByTestId('cliente-total').props.children).toBe('$64.000');
  });
});
