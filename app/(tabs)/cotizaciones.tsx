import React from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import TabScreenWrapper from '@/components/TabScreenWrapper';
import { CotizacionesVista } from '@/components/taller/CotizacionesVista';
import { useMarcoListaStyle } from '@/components/navigation/marcoLista';
import { MINIMAL } from '@/components/minimal/tokens';

export default function CotizacionesScreen() {
  const params = useLocalSearchParams<{ estado?: string | string[] }>();
  const estado = Array.isArray(params.estado) ? params.estado[0] : params.estado;
  const marcoLista = useMarcoListaStyle();

  return (
    <View style={{ flex: 1, backgroundColor: MINIMAL.fondo }}>
      <TabScreenWrapper style={[marcoLista, { backgroundColor: MINIMAL.fondo }]}>
        <CotizacionesVista estadoInicial={estado ?? null} />
      </TabScreenWrapper>
    </View>
  );
}
