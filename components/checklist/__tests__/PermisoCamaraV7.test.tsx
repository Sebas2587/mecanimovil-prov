import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ChecklistItemRenderer } from '@/components/checklist/ChecklistItemRenderer';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('@/components/checklist/ChecklistSignatureModal', () => ({ ChecklistSignatureModal: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

describe('Checklist: permiso de cámara en contexto', () => {
  it('si la cámara está denegada, ofrece Ajustes y elegir de la galería', async () => {
    const takePicture = jest.fn(async () => ({ success: false, message: 'Permisos de cámara denegados' }));
    const pickFromGallery = jest.fn(async () => ({ success: false, message: 'Captura cancelada' }));
    const ui = await render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ChecklistItemRenderer
        item={{ id: 1, tipo_pregunta: 'PHOTO', pregunta: 'Foto del filtro', obligatorio: false } as never}
        response={null}
        onSave={jest.fn(async () => ({}))}
        saving={false}
        instance={{ id: 1, respuestas: [] } as never}
        finalizeChecklist={jest.fn(async () => ({}))}
        takePicture={takePicture}
        pickFromGallery={pickFromGallery}
      />
      </QueryClientProvider>,
    );
    await fireEvent.press(ui.getByText('Tomar foto'));
    await waitFor(() => expect(ui.getByTestId('checklist-permiso-camara')).toBeTruthy());
    expect(ui.getByText('Elegir de la galería')).toBeTruthy();
    await fireEvent.press(ui.getByText('Elegir de la galería'));
    await waitFor(() => expect(pickFromGallery).toHaveBeenCalled());
  });
});
