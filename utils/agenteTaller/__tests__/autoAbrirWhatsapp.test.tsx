import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useConversacionAgente } from '@/hooks/useConversacionAgente';
import { preguntar } from '@/services/agenteTallerService';

jest.mock('@/services/agenteTallerService', () => ({
  sesionNueva: () => ({ hiloId: null, razona: true }),
  preguntar: jest.fn(),
}));
jest.mock('@/utils/haptics', () => ({
  haptics: { seleccion: jest.fn() },
}));

const preguntarMock = jest.mocked(preguntar);

function Harness({ confirmar }: { confirmar?: string }) {
  const { enviar } = useConversacionAgente();
  const { Pressable, Text } = require('react-native');
  return (
    <Pressable onPress={() => void enviar('sí', confirmar)}>
      <Text>Aprobar</Text>
    </Pressable>
  );
}

describe('useConversacionAgente — apertura automática de WhatsApp tras aprobar', () => {
  it('abre WhatsApp automáticamente al confirmar cuando autoAbrir es true', async () => {
    const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    preguntarMock.mockResolvedValueOnce({
      titulo: 'WhatsApp listo para enviar',
      texto: 'Listo: emití la cotización y abro WhatsApp.',
      whatsapp: {
        telefono: '+56977776666',
        texto: 'Hola Pedro, aquí va tu cotización.',
        autoAbrir: true,
      },
      linkPublico: 'https://mecanimovil-usuarios.vercel.app/cotizacion/tok123',
      pdfUrl: 'https://mecanimovil-api.onrender.com/api/ordenes/cotizaciones-publicas/tok123/pdf/',
    });

    const qc = new QueryClient();
    const vista = await render(
      <QueryClientProvider client={qc}>
        <Harness confirmar="tok-confirm-1" />
      </QueryClientProvider>,
    );

    await fireEvent.press(vista.getByText('Aprobar'));

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith(expect.stringContaining('https://wa.me/56977776666?text='));
    });
    openSpy.mockRestore();
  });

  it('no abre WhatsApp automáticamente si autoAbrir es false', async () => {
    const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    preguntarMock.mockResolvedValueOnce({
      titulo: 'Enviado por correo',
      texto: 'Listo: envié el correo.',
      whatsapp: {
        telefono: '+56977776666',
        texto: 'Hola Pedro',
        autoAbrir: false,
      },
    });

    const qc = new QueryClient();
    const vista = await render(
      <QueryClientProvider client={qc}>
        <Harness confirmar="tok-confirm-2" />
      </QueryClientProvider>,
    );

    await fireEvent.press(vista.getByText('Aprobar'));
    await waitFor(() => expect(preguntarMock).toHaveBeenCalled());
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });
});
