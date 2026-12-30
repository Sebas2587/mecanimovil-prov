import EncabezadoMinimal from '@/components/minimal/EncabezadoMinimal';
import { MINIMAL, MINIMAL_RADIO, MINIMAL_ESPACIO, MINIMAL_TEXTO } from '@/components/minimal/tokens';
import { ONBOARDING_OSCURO } from '@/components/minimal/paletaOnboarding';
import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { TextoOnboarding as Text } from '@/components/minimal/textoOnboarding';
import { Redirect, useRootNavigationState, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { OnboardingScreenLayout } from '@/components/onboarding';
import { InstitutionalIcon } from '@/components/ui/InstitutionalIcon';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { COLORS } from '@/app/design-system/tokens';
import { Card } from '@/app/design-system/components';
import { institutionalStatusColors } from '@/app/design-system/styles/institutionalSemantic';
import { onboardingStyles } from '@/components/minimal/onboardingOscuro';
import OnboardingPrimaryButton from '@/components/onboarding/OnboardingPrimaryButton';
import logger from '@/utils/logger';

const I = ONBOARDING_OSCURO;

interface EstadisticasDocumentos {
  totalSubidos: number;
  obligatoriosSubidos: number;
  opcionalesSubidos: number;
  totalObligatorios: number;
  totalOpcionales: number;
}

export default function CuentaEnRevisionScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const { estadoProveedor, refrescarEstadoProveedor, isLoading: authLoading } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const navigationReady = Boolean(rootNavigationState?.key);

  if (!navigationReady || authLoading || !estadoProveedor) {
    return (
      <OnboardingScreenLayout>
        <View style={onboardingStyles.loadingCenter}>
          <ActivityIndicator size="large" color={I.primary} />
          <Text style={onboardingStyles.loadingText}>Cargando estado…</Text>
        </View>
      </OnboardingScreenLayout>
    );
  }

  if (estadoProveedor.estado_verificacion === 'aprobado') {
    return <Redirect href="/(tabs)" />;
  }

  if (!estadoProveedor.tiene_perfil || !estadoProveedor.onboarding_completado) {
    return <Redirect href="/(onboarding)/tipo-cuenta" />;
  }

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refrescarEstadoProveedor();
    } catch (error) {
      logger.error('Error refrescando estado:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const obtenerEstadoTexto = (estado: string) => {
    switch (estado) {
      case 'pendiente':
        return 'Pendiente de revisión';
      case 'en_revision':
        return 'En revisión';
      case 'revision_documentos':
        return 'Revisión de documentos';
      case 'verificado':
        return 'Verificado';
      case 'rechazado':
        return 'Rechazado';
      default:
        return 'Pendiente de revisión';
    }
  };

  const obtenerEstadoColor = (estado: string) => {
    switch (estado) {
      case 'pendiente':
        return institutionalStatusColors('warning').icon;
      case 'en_revision':
        return I.primary;
      case 'revision_documentos':
        return institutionalStatusColors('info').icon;
      case 'verificado':
        return I.semanticUp;
      case 'rechazado':
        return I.semanticDown;
      default:
        return institutionalStatusColors('warning').icon;
    }
  };

  const obtenerEstadoIcono = (estado: string) => {
    switch (estado) {
      case 'pendiente':
        return 'time-outline';
      case 'en_revision':
        return 'eye-outline';
      case 'revision_documentos':
        return 'document-text-outline';
      case 'verificado':
        return 'checkmark-circle-outline';
      case 'rechazado':
        return 'close-circle-outline';
      default:
        return 'time-outline';
    }
  };

  const obtenerMensajePrincipal = (estado: string) => {
    switch (estado) {
      case 'pendiente':
        return 'Tu registro está completo y ha sido enviado a nuestro equipo de verificación.';
      case 'en_revision':
        return 'Nuestro equipo está revisando tu información y documentos.';
      case 'revision_documentos':
        return 'Estamos verificando la autenticidad de tus documentos.';
      case 'verificado':
        return '¡Felicitaciones! Tu cuenta ha sido verificada exitosamente.';
      case 'rechazado':
        return 'Hemos encontrado algunos problemas con tu registro que necesitan ser corregidos.';
      default:
        return 'Tu registro está siendo procesado por nuestro equipo.';
    }
  };

  const obtenerMensajeSecundario = (estado: string) => {
    switch (estado) {
      case 'pendiente':
        return 'Te notificaremos en 1 a 3 días hábiles.';
      case 'en_revision':
        return 'Te notificaremos en 1 a 2 días hábiles.';
      case 'revision_documentos':
        return 'La verificación puede tomar hasta 24 horas.';
      case 'verificado':
        return 'Ya puedes recibir órdenes de servicio.';
      case 'rechazado':
        return 'Revisa los comentarios de nuestro equipo y corrige la información requerida.';
      default:
        return 'Te mantendremos informado sobre el progreso de tu verificación.';
    }
  };

  const irASubirDocumentos = () => {
    router.push('/(onboarding)/subir-documentos');
  };

  const irAInicio = () => {
    router.replace('/(tabs)');
  };

  const cerrarSesion = () => {
    router.replace('/(auth)/login');
  };

  const renderEstadoCard = () => {
    const estado = estadoProveedor?.estado_verificacion || 'pendiente';
    const color = obtenerEstadoColor(estado);
    const icono = obtenerEstadoIcono(estado);
    
    return (
      <Card elevated padding="host" style={[{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }, styles.estadoCard, { borderLeftColor: color }]}>
        <View style={styles.estadoHeader}>
          <InstitutionalIcon name={icono as any} size={32} color={color}  strokeWidth={ICON_STROKE_WIDTH} />
          <View style={styles.estadoInfo}>
            <Text style={[styles.estadoTitulo, { color }]}>
              {obtenerEstadoTexto(estado)}
            </Text>
            <Text style={styles.estadoFecha}>
              Última actualización: {new Date().toLocaleDateString()}
            </Text>
          </View>
        </View>
        
        <Text style={styles.estadoMensaje}>
          {obtenerMensajePrincipal(estado)}
        </Text>
        
        <Text style={styles.estadoDetalle}>
          {obtenerMensajeSecundario(estado)}
        </Text>
      </Card>
    );
  };

  const renderInformacionPerfil = () => {
    const tipoProveedor = estadoProveedor?.tipo_proveedor || 'proveedor';
    const nombre = estadoProveedor?.nombre || 'Tu negocio';
    
    return (
      <Card elevated padding="host" style={[{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }, styles.infoCard]}>
        <View style={styles.infoHeader}>
          <InstitutionalIcon 
            name={tipoProveedor === 'taller' ? 'business-outline' : 'person-outline'} 
            size={24} 
            color={I.primary} 
           strokeWidth={ICON_STROKE_WIDTH} />
          <Text style={styles.infoTitulo}>Información del perfil</Text>
        </View>
        
        <View style={styles.infoDetalle}>
          <Text style={styles.infoLabel}>Nombre:</Text>
          <Text style={styles.infoValor}>{nombre}</Text>
        </View>
        
        <View style={styles.infoDetalle}>
          <Text style={styles.infoLabel}>Tipo:</Text>
          <Text style={styles.infoValor}>
            {tipoProveedor === 'taller' ? 'Taller mecánico' : 'Mecánico a domicilio'}
          </Text>
        </View>
        
        <View style={styles.infoDetalle}>
          <Text style={styles.infoLabel}>Estado del registro:</Text>
          <Text style={[styles.infoValor, { color: I.semanticUp }]}>
            {estadoProveedor?.onboarding_completado ? 'Completado' : 'Pendiente'}
          </Text>
        </View>
      </Card>
    );
  };

  const renderDocumentosStatus = () => {
    // Por ahora, asumimos que si tiene onboarding completado, los documentos están en proceso
    // En el futuro, se puede agregar un campo específico para documentos en EstadoProveedor
    const documentosEnProceso = estadoProveedor?.onboarding_completado || false;
    
    const docColor = documentosEnProceso ? I.semanticUp : institutionalStatusColors('warning').icon;

    return (
      <Card elevated padding="host" style={[{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }, styles.documentosCard]}>
        <View style={styles.documentosHeader}>
          <InstitutionalIcon 
            name="document-text-outline" 
            size={24} 
            color={docColor}
           strokeWidth={ICON_STROKE_WIDTH} />
          <Text style={styles.documentosTitulo}>Estado de documentos</Text>
        </View>
        
        <View style={styles.documentosStatus}>
          <InstitutionalIcon 
            name={documentosEnProceso ? 'checkmark-circle' : 'time'} 
            size={20} 
            color={docColor}
           strokeWidth={ICON_STROKE_WIDTH} />
          <Text style={[
            styles.documentosTexto,
            { color: docColor }
          ]}>
            {documentosEnProceso ? 'Documentos en revisión' : 'Documentos pendientes'}
          </Text>
        </View>
        
        {!documentosEnProceso && (
          <OnboardingPrimaryButton
            label="Subir documentos"
            onPress={irASubirDocumentos}
          />
        )}
      </Card>
    );
  };

  const renderAcciones = () => {
    const cuentaAprobada = estadoProveedor?.estado_verificacion === 'aprobado';
    
    return (
      <View style={styles.accionesContainer}>
        {cuentaAprobada ? (
          <OnboardingPrimaryButton
            label="Ir a la aplicación"
            onPress={irAInicio}
          />
        ) : (
          <View style={styles.accionesDisponibles}>
            <TouchableOpacity 
              style={styles.accionSecundaria}
              onPress={onRefresh}
            >
              <InstitutionalIcon name="refresh-outline" size={20} color={I.primary} strokeWidth={ICON_STROKE_WIDTH} />
              <Text style={styles.accionSecundariaTexto}>Actualizar estado</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.accionSecundaria}
              onPress={cerrarSesion}
            >
              <InstitutionalIcon name="log-out-outline" size={20} color={I.semanticDown} strokeWidth={ICON_STROKE_WIDTH} />
              <Text style={[styles.accionSecundariaTexto, { color: I.semanticDown }]}>
                Cerrar sesión
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <OnboardingScreenLayout
      scrollProps={{
        refreshControl: <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />,
      }}
    >
      <EncabezadoMinimal title="Estado de tu cuenta" subtitle="Verificación de proveedor" />

        {renderEstadoCard()}
        {renderInformacionPerfil()}
        {renderDocumentosStatus()}
        {renderAcciones()}

        <Card elevated padding="host" style={[{ backgroundColor: MINIMAL.tarjeta, borderColor: MINIMAL.borde, borderRadius: MINIMAL_RADIO.tarjeta, padding: MINIMAL_ESPACIO.xl, marginBottom: MINIMAL_ESPACIO.xxl }, styles.ayudaContainer]}>
          <InstitutionalIcon name="help-circle-outline" size={24} color={I.mutedSoft} strokeWidth={ICON_STROKE_WIDTH} />
          <Text style={styles.ayudaTitulo}>¿Necesitas ayuda?</Text>
          <Text style={styles.ayudaTexto}>
            Contacta a nuestro equipo de soporte.
          </Text>
        </Card>
    </OnboardingScreenLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  headerTitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: 'bold',
    color: I.ink,
    marginTop: 15,
    marginBottom: 5,
  },
  headerSubtitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    color: I.body,
  },
  estadoCard: {
    marginBottom: MINIMAL_ESPACIO.xxl,
    borderLeftWidth: 4,
  },
  estadoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  estadoInfo: {
    flex: 1,
    marginLeft: 15,
  },
  estadoTitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  estadoFecha: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    color: I.mutedSoft,
  },
  estadoMensaje: {
    fontSize: MINIMAL_TEXTO.cuerpo.fontSize,
    color: I.ink,
    marginBottom: 10,
    lineHeight: 22,
  },
  estadoDetalle: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    color: I.body,
    lineHeight: 20,
  },
  infoCard: {
    marginBottom: MINIMAL_ESPACIO.xxl,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  infoTitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: 'bold',
    color: I.ink,
    marginLeft: 10,
  },
  infoDetalle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoLabel: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    color: I.body,
  },
  infoValor: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    fontWeight: 'bold',
    color: I.ink,
  },
  documentosCard: {
    marginBottom: MINIMAL_ESPACIO.xxl,
  },
  documentosHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  documentosTitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: 'bold',
    color: I.ink,
    marginLeft: 10,
  },
  documentosStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  documentosTexto: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  accionesContainer: {
    marginBottom: 20,
  },
  accionesDisponibles: {
    gap: 10,
  },
  accionSecundaria: {
    backgroundColor: I.canvas,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: I.hairline,
  },
  accionSecundariaTexto: {
    color: I.primary,
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  ayudaContainer: {
    alignItems: 'center',
  },
  ayudaTitulo: {
    fontSize: MINIMAL_TEXTO.seccion.fontSize,
    fontWeight: 'bold',
    color: I.ink,
    marginTop: 10,
    marginBottom: 10,
  },
  ayudaTexto: {
    fontSize: MINIMAL_TEXTO.secundario.fontSize,
    color: I.body,
    textAlign: 'left',
    lineHeight: 20,
  },
}); 