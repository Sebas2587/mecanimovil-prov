import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  useWindowDimensions,
  Pressable,
  type AlertButton,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft, ChevronRight, Lock, MapPin, Upload } from 'lucide-react-native';
import {
  perfilAPI,
  documentosAPI,
  type ActualizarPerfilRequest,
  type TipoDocumento
} from '@/services/api';
import ServerConfig from '@/services/serverConfig';
import PhoneInput, { validateFullPhone } from '@/components/ui/PhoneInput';
import {
  usePerfilDocumentosQuery,
  perfilTiposDocumentoInfo,
  type DocumentoLocalRow,
} from '@/hooks/usePerfilDocumentosQuery';
import logger from '@/utils/logger';
import { FuenteMinimalContext, TextoMinimal } from '@/components/minimal/base';
import { useFuenteMinimal } from '@/components/minimal/fuente';
import { MINIMAL, MINIMAL_ESTADO, MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { candidatasFotoPerfil, esFotoAbsoluta, inicialesPerfil, resolverFotoPerfil } from '@/utils/fotoPerfilMinimal';

interface DocumentoLocal extends DocumentoLocalRow {}

type Aviso = { titulo: string; mensaje: string; botones: AlertButton[] };

const sinContorno = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

function conCache(url: string, version: number): string {
  if (/^(data:|blob:|file:|content:)/i.test(url)) return url;
  return url + (url.includes('?') ? '&' : '?') + 'v=' + version;
}

function Etiqueta({ children }: { children: string }) {
  return <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario} style={styles.etiqueta}>{children}</TextoMinimal>;
}

function Lectura({ etiqueta, valor, bloqueado = false, ubicacion = false }: { etiqueta: string; valor: string; bloqueado?: boolean; ubicacion?: boolean }) {
  return (
    <View style={styles.campo}>
      <View style={styles.etiquetaFila}>
        <TextoMinimal peso="medio" size={14} color={MINIMAL.secundario}>{etiqueta}</TextoMinimal>
        {bloqueado ? (
          <View style={styles.bloqueo} accessibilityLabel="No editable">
            <Lock size={13} color={MINIMAL.tenue} strokeWidth={1.7} />
            <TextoMinimal size={12} color={MINIMAL.tenue}>No editable</TextoMinimal>
          </View>
        ) : null}
      </View>
      <View style={styles.lectura}>
        {ubicacion ? <MapPin size={16} color={MINIMAL.tenue} strokeWidth={1.7} /> : null}
        <TextoMinimal size={15} color={MINIMAL.secundario} style={styles.crece}>{valor}</TextoMinimal>
      </View>
    </View>
  );
}

export default function ConfiguracionPerfilScreen() {
  const insets = useSafeAreaInsets();
  const {
    estadoProveedor,
    usuario,
    isLoading: cargandoSesion,
    refrescarEstadoProveedor,
    obtenerNombreProveedor,
    obtenerDatosCompletosProveedor
  } = useAuth();
  const cuentaAprobada = estadoProveedor?.estado_verificacion === 'aprobado';
  const {
    documentos,
    tiposDocumento,
    loading: loadingDocumentos,
    error: errorDocumentos,
    refresh: refreshDocumentos,
  } = usePerfilDocumentosQuery(cuentaAprobada);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const handleBack = () => {
    const canGoBack = (router as any)?.canGoBack?.();
    if (canGoBack) {
      router.back();
      return;
    }
    // Web: si no hay historial (refresh / deep link), volver a Perfil.
    router.replace('/(tabs)/perfil');
  };

  // Estados para datos del perfil
  const [datosPersonales, setDatosPersonales] = useState({
    nombre: '',
    telefono: '',
    email: '',
    descripcion: '',
    politicas_cotizacion: '',
    dias_validez_cotizacion: 30,
    direccion: '',
  });

  // Foto recién subida en esta pantalla.
  const [fotoPerfilUri, setFotoPerfilUri] = useState<string | null>(null);
  const [fotosFallidas, setFotosFallidas] = useState<string[]>([]);
  const [mediaBase, setMediaBase] = useState<string | null>(() => ServerConfig.getInstance().getMediaURLSync());
  const [versionFoto] = useState(() => Date.now());
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const inter = useFuenteMinimal();
  const { width: ancho } = useWindowDimensions();

  const avisar = useCallback((titulo: string, mensaje?: string, botones?: AlertButton[]) => {
    setAvisos(prev => [...prev, {
      titulo,
      mensaje: mensaje || '',
      botones: botones && botones.length ? botones : [{ text: 'Entendido' }],
    }]);
  }, []);

  // Misma foto y prioridad que la pantalla de perfil.
  const fotoTaller = estadoProveedor?.datos_proveedor?.foto_perfil;
  const candidatasFoto = useMemo(
    () => candidatasFotoPerfil({ esMecanico: false, fotoTaller, fotoUsuario: usuario?.foto_perfil }),
    [fotoTaller, usuario?.foto_perfil],
  );
  const necesitaMediaBase = candidatasFoto.some(f => !esFotoAbsoluta(f));
  useEffect(() => {
    if (!necesitaMediaBase) return;
    let vigente = true;
    ServerConfig.getInstance().getMediaBaseURL()
      .then(base => { if (vigente) setMediaBase(base); })
      .catch(() => { /* Sin URL resoluble se muestran las iniciales. */ });
    return () => { vigente = false; };
  }, [necesitaMediaBase]);
  const fotosResueltas = useMemo(() => {
    if (necesitaMediaBase && !mediaBase) return [];
    return candidatasFoto
      .map(f => resolverFotoPerfil(f, mediaBase))
      .filter((f): f is string => Boolean(f))
      .map(f => conCache(f, versionFoto));
  }, [candidatasFoto, mediaBase, necesitaMediaBase, versionFoto]);

  const [tabActiva, setTabActiva] = useState<'datos' | 'documentos'>('datos');

  const tiposDocumentoInfo = perfilTiposDocumentoInfo;

  const sincronizarDatosPersonales = useCallback(async () => {
    const datosCompletos = obtenerDatosCompletosProveedor();
    setDatosPersonales({
      nombre: datosCompletos.nombre,
      telefono: datosCompletos.telefono,
      email: datosCompletos.email,
      descripcion: datosCompletos.descripcion,
      politicas_cotizacion: datosCompletos.politicas_cotizacion || '',
      dias_validez_cotizacion: datosCompletos.dias_validez_cotizacion || 30,
      direccion: datosCompletos.direccion,
    });

  }, [obtenerDatosCompletosProveedor]);

  useEffect(() => {
    // Al abrir un enlace directo, esperar a que se cargue la sesión.
    if (!cuentaAprobada && cargandoSesion) return;
    if (!cuentaAprobada) {
      avisar(
        'Acceso Restringido',
        'Solo los proveedores con cuenta aprobada pueden gestionar su perfil.',
        [{ text: 'Entendido', onPress: () => router.back() }]
      );
      return;
    }
    void sincronizarDatosPersonales();
  }, [cuentaAprobada, sincronizarDatosPersonales, cargandoSesion]);

  const loading = loadingDocumentos && documentos.length === 0;

  const manejarSubidaFoto = async (result: any) => {
    try {
      setUploadingPhoto(true);

      logger.log('📷 Resultado de ImagePicker:', result);

      // Validar que result tenga assets y que no esté vacío
      if (!result || !result.assets || result.assets.length === 0) {
        throw new Error('No se seleccionó ninguna imagen');
      }

      // CORREGIDO: Preparar archivo correctamente para React Native
      const asset = result.assets[0];
      if (!asset || !asset.uri) {
        throw new Error('La imagen seleccionada no es válida');
      }

      const archivo = {
        uri: asset.uri,
        type: asset.mimeType || asset.type || 'image/jpeg',
        name: asset.fileName || asset.name || `foto_perfil_${Date.now()}.jpg`,
        fileSize: asset.fileSize,
      };

      // Optimista: mostrar inmediatamente la imagen seleccionada (especialmente en web)
      // para que el usuario vea el cambio sin esperar al backend.
      setFotoPerfilUri(`${archivo.uri}${archivo.uri.includes('?') ? '&' : '?'}local=1&v=${Date.now()}`);

      logger.log('📷 Subiendo foto de perfil (datos completos):', {
        uri: archivo.uri,
        type: archivo.type,
        name: archivo.name,
        fileSize: asset.fileSize,
        width: asset.width,
        height: asset.height,
      });

      // CORREGIDO: Usar perfilAPI correctamente (ahora usa fetch nativo para mejor compatibilidad)
      const resp = await perfilAPI.actualizarFotoPerfil(archivo);

      // Intentar extraer URL nueva desde la respuesta; si no viene, se refresca estado igual.
      const nuevaUrl =
        (resp as any)?.foto_perfil ||
        (resp as any)?.foto ||
        (resp as any)?.user?.foto_perfil ||
        (resp as any)?.usuario?.foto_perfil;
      if (typeof nuevaUrl === 'string' && nuevaUrl) {
        try {
          const base = esFotoAbsoluta(nuevaUrl) ? null : await ServerConfig.getInstance().getMediaBaseURL();
          const resuelta = resolverFotoPerfil(nuevaUrl, base);
          if (resuelta) setFotoPerfilUri(conCache(resuelta, Date.now()));
        } catch {
          // Se conserva la imagen local recién subida.
        }
      }

      // Actualizar el estado del proveedor para reflejar la nueva foto
      await refrescarEstadoProveedor();

      avisar('Éxito', 'Foto de perfil actualizada exitosamente');
    } catch (error: any) {
      // Log detallado solo en desarrollo
      if (__DEV__) {
        logger.error('❌ Error subiendo foto (detalles - solo en desarrollo):', {
          message: error instanceof Error ? error.message : 'Error desconocido',
          code: error.code,
          name: error.name,
        });
      }

      // Mostrar mensaje de error amigable al usuario
      // El mensaje ya viene formateado desde perfilAPI.actualizarFotoPerfil
      const errorMessage = error instanceof Error
        ? error.message
        : 'Error desconocido al subir la foto. Por favor, intenta nuevamente.';

      avisar(
        'Error al subir foto',
        errorMessage,
        [{ text: 'Entendido', style: 'default' }]
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const manejarSubidaDocumento = async (
    tipoDocumento: { key: string; label: string },
    archivo: { uri: string; type: string; name: string; fileName: string; fileType: string }
  ) => {
    try {
      setSaving(true);

      // Verificar si ya existe un documento de este tipo
      const documentoExistente = (documentos || []).find(doc => doc?.tipo_documento === tipoDocumento.key);

      if (documentoExistente && documentoExistente.id) {
        // Si es obligatorio, requiere verificación
        if (tiposDocumentoInfo[tipoDocumento.key as keyof typeof tiposDocumentoInfo]?.esObligatorio) {
          avisar(
            'Documento Obligatorio',
            'Este documento requiere verificación del administrador. ¿Desea reemplazarlo?',
            [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Reemplazar',
                onPress: async () => {
                  if (documentoExistente.id) {
                    await perfilAPI.actualizarDocumento(documentoExistente.id, archivo);
                    avisar('Éxito', 'Documento actualizado. Está en proceso de verificación.');
                    await refreshDocumentos();
                  }
                }
              }
            ]
          );
        } else {
          // Si es opcional, actualizar directamente
          if (documentoExistente.id) {
            await perfilAPI.actualizarDocumento(documentoExistente.id, archivo);
            avisar('Éxito', 'Documento actualizado correctamente.');
            await refreshDocumentos();
          }
        }
      } else {
        // Subir nuevo documento (CORREGIDO: orden de parámetros)
        await documentosAPI.subirDocumento(archivo, tipoDocumento.key);
        avisar('Éxito', 'Documento subido correctamente.');
        await refreshDocumentos();
      }

    } catch (error) {
      logger.error('❌ Error con documento (detalles):', {
        error: error,
        message: error instanceof Error ? error.message : 'Error desconocido',
        tipo: tipoDocumento.key,
      });
      avisar('Error', `No se pudo subir el documento ${tipoDocumento.label}. Por favor, inténtalo de nuevo.`);
    } finally {
      setSaving(false);
    }
  };

  // Función helper para abrir ImagePicker y manejar documentos
  const abrirGaleriaParaDocumento = async (tipoDocumento: TipoDocumento) => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        // Preparar archivo correctamente para React Native
        const asset = result.assets[0];
        if (!asset || !asset.uri) {
          avisar('Error', 'La imagen seleccionada no es válida');
          return;
        }

        const archivo = {
          uri: asset.uri,
          type: asset.mimeType || asset.type || 'image/jpeg',
          name: asset.fileName || `documento_${tipoDocumento.key}_${Date.now()}.jpg`,
          fileName: asset.fileName || `documento_${tipoDocumento.key}_${Date.now()}.jpg`,
          fileType: asset.mimeType || asset.type || 'image/jpeg',
        };

        await manejarSubidaDocumento({ key: tipoDocumento.key, label: tipoDocumento.label }, archivo);
      }
    } catch (error) {
      logger.error('Error al abrir galería:', error);
      avisar('Error', 'No se pudo abrir la galería de fotos.');
    }
  };

  // Función helper para abrir ImagePicker y manejar foto de perfil
  const abrirGaleriaParaFotoPerfil = async () => {
    try {
      // Solicitar permisos
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        avisar('Permisos Necesarios', 'Necesitas permitir el acceso a la galería para subir fotos.');
        return;
      }

      // Abrir selector de imágenes
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1], // Cuadrado para foto de perfil
        quality: 0.8,
      });

      if (!result.canceled) {
        await manejarSubidaFoto(result);
      }
    } catch (error) {
      logger.error('Error al abrir galería:', error);
      avisar('Error', 'No se pudo abrir la galería de fotos.');
    }
  };

  const guardarDatosPersonales = async () => {
    const phoneErr = validateFullPhone(datosPersonales.telefono);
    if (phoneErr) {
      avisar('Teléfono', phoneErr);
      return;
    }

    try {
      setSaving(true);

      const datos: ActualizarPerfilRequest = {
        // Solo incluir campos que han cambiado
        ...(datosPersonales.nombre && { nombre: datosPersonales.nombre }),
        ...(datosPersonales.telefono && { telefono: datosPersonales.telefono }),
        ...(datosPersonales.descripcion && { descripcion: datosPersonales.descripcion }),
        politicas_cotizacion: datosPersonales.politicas_cotizacion,
        dias_validez_cotizacion: Math.min(
          90,
          Math.max(1, Math.round(Number(datosPersonales.dias_validez_cotizacion) || 30)),
        ),
        // Solo incluir dirección para mecánicos a domicilio
        ...(estadoProveedor?.tipo_proveedor === 'mecanico' && datosPersonales.direccion && { direccion: datosPersonales.direccion }),
      };

      await perfilAPI.actualizarDatosProveedor(datos);

      avisar('Éxito', 'Datos personales actualizados correctamente.');
      setHasChanges(false);

      // Refrescar estado del proveedor
      await refrescarEstadoProveedor();

    } catch (error: any) {
      logger.error('Error actualizando datos:', error);
      avisar(
        'Error',
        error.response?.data?.error || 'No se pudieron actualizar los datos.'
      );
    } finally {
      setSaving(false);
    }
  };

  const formatearFecha = (fecha: string) => {
    try {
      return new Date(fecha).toLocaleDateString('es-CL', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'Fecha inválida';
    }
  };

  const obtenerTextoEstado = (verificado: boolean | undefined) => {
    return verificado ? 'Verificado' : 'Pendiente';
  };

  const getDocumentosObligatorios = () => {
    return (documentos || []).filter(doc => doc?.esObligatorio &&
      getDocumentosSegunTipoProveedor().includes(doc?.tipo_documento)
    );
  };

  const getDocumentosOpcionales = () => {
    return (documentos || []).filter(doc => !doc?.esObligatorio &&
      getDocumentosSegunTipoProveedor().includes(doc?.tipo_documento)
    );
  };

  const getTiposDocumentoFaltantes = () => {
    const tiposExistentes = (documentos || []).map(doc => doc?.tipo_documento).filter(Boolean);
    return Object.keys(tiposDocumentoInfo).filter(tipo => !tiposExistentes.includes(tipo));
  };

  // Filtrar documentos según el tipo de proveedor
  const getDocumentosSegunTipoProveedor = () => {
    const tipoProveedor = estadoProveedor?.tipo_proveedor;

    // Documentos comunes a todos los tipos de proveedor
    const documentosComunes = ['dni_frontal', 'dni_trasero', 'licencia_conducir', 'rut_fiscal'];

    // Documentos específicos según el tipo de proveedor
    const documentosEspecificos = {
      'taller': ['foto_fachada', 'foto_interior', 'foto_equipos'],
      'mecanico': ['foto_vehiculo', 'foto_herramientas'] // Mecánico a domicilio necesita foto del vehículo y herramientas
    };

    const documentosPermitidos = [
      ...documentosComunes,
      ...(documentosEspecificos[tipoProveedor as keyof typeof documentosEspecificos] || [])
    ];

    return documentosPermitidos;
  };

  const getTiposDocumentoFaltantesSegunTipo = () => {
    const tiposExistentes = (documentos || []).map(doc => doc?.tipo_documento).filter(Boolean);
    const documentosPermitidos = getDocumentosSegunTipoProveedor();

    const faltantes = documentosPermitidos.filter(tipo => {
      const tipoInfo = tiposDocumentoInfo[tipo as keyof typeof tiposDocumentoInfo];
      const noExiste = !tiposExistentes.includes(tipo);
      const tieneInfo = !!tipoInfo;

      if (__DEV__) {
        logger.log(`📄 Tipo: ${tipo}, Existe: ${!noExiste}, TieneInfo: ${tieneInfo}, Permitido: ${documentosPermitidos.includes(tipo)}`);
      }

      return noExiste && tieneInfo;
    });

    if (__DEV__) {
      logger.log('📊 Documentos permitidos:', documentosPermitidos);
      logger.log('📊 Tipos existentes:', tiposExistentes);
      logger.log('📊 Documentos faltantes:', faltantes);
      logger.log('📊 Tipo proveedor:', estadoProveedor?.tipo_proveedor);
    }

    return faltantes;
  };

  const nombreVisible = obtenerNombreProveedor() || datosPersonales.nombre || 'Proveedor';

  const entrada = (
    campo: 'nombre' | 'descripcion' | 'politicas_cotizacion' | 'direccion',
    etiqueta: string,
    placeholder: string,
    multilinea = false,
  ) => (
    <TextInput
      style={[styles.input, multilinea ? styles.multiline : null, inter ? { fontFamily: MINIMAL_FUENTE.regular } : null, sinContorno as any]}
      value={datosPersonales[campo]}
      onChangeText={(value) => {
        setDatosPersonales(prev => ({ ...prev, [campo]: value }));
        setHasChanges(true);
      }}
      placeholder={placeholder}
      placeholderTextColor={MINIMAL.tenue}
      selectionColor={MINIMAL.tinta}
      keyboardAppearance="dark"
      accessibilityLabel={etiqueta}
      testID={'gestionar-' + campo}
      multiline={multilinea}
      numberOfLines={multilinea ? 4 : undefined}
    />
  );

  const botonDocumento = (tipo: string, nombre: string, actualizar: boolean) => (
    <Pressable
      onPress={() => abrirGaleriaParaDocumento({ key: tipo, label: nombre } as TipoDocumento)}
      disabled={saving || uploadingPhoto}
      accessibilityRole="button"
      accessibilityLabel={(actualizar ? 'Actualizar ' : 'Subir ') + nombre}
      testID={'gestionar-documento-' + tipo}
      style={({ pressed }) => [styles.docBoton, (pressed || saving || uploadingPhoto) && styles.presionado]}
    >
      {!actualizar ? <Upload size={15} color={MINIMAL.tinta} strokeWidth={1.7} /> : null}
      <TextoMinimal peso="medio" size={14}>{actualizar ? 'Actualizar' : 'Subir'}</TextoMinimal>
    </Pressable>
  );

  const filaDocumentoSubido = (documento: DocumentoLocal, opcional: boolean) => {
    const tono = opcional ? null : documento.verificado ? MINIMAL_ESTADO.ok : MINIMAL_ESTADO.parcial;
    return (
      <View key={documento.id ?? documento.tipo_documento} style={styles.docFila}>
        <View style={styles.docTitulo}>
          <TextoMinimal peso="medio" size={15} style={styles.docNombre}>{documento.nombre_amigable || documento.tipo_documento}</TextoMinimal>
          <TextoMinimal size={13} color={tono ? tono.texto : MINIMAL.tenue}>
            {opcional ? 'Opcional' : documento.verificado ? 'Verificado' : 'Pendiente'}
          </TextoMinimal>
        </View>
        {documento.descripcion ? <TextoMinimal size={13} color={MINIMAL.tenue}>{documento.descripcion}</TextoMinimal> : null}
        {documento.comentarios_verificacion ? (
          <TextoMinimal size={13} color={MINIMAL.secundario}>{documento.comentarios_verificacion}</TextoMinimal>
        ) : null}
        <View style={styles.docPie}>
          <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.crece}>
            {formatearFecha(documento.fecha_subida || '')}
          </TextoMinimal>
          {botonDocumento(documento.tipo_documento, documento.nombre_amigable, true)}
        </View>
      </View>
    );
  };

  const faltantes = getTiposDocumentoFaltantesSegunTipo();
  const filaDocumentoFaltante = (tipo: string) => {
    const info = tiposDocumentoInfo[tipo as keyof typeof tiposDocumentoInfo];
    return (
      <View key={tipo} style={[styles.docFila, styles.docFilaHorizontal]}>
        <View style={styles.crece}>
          <TextoMinimal peso="medio" size={15}>{info.nombre}</TextoMinimal>
          <TextoMinimal size={13} color={MINIMAL.tenue}>{info.descripcion}</TextoMinimal>
        </View>
        {botonDocumento(tipo, info.nombre, false)}
      </View>
    );
  };

  const obligatorios = getDocumentosObligatorios();
  const opcionales = getDocumentosOpcionales();
  const faltantesObligatorios = faltantes.filter(tipo => tiposDocumentoInfo[tipo as keyof typeof tiposDocumentoInfo]?.esObligatorio);
  const faltantesOpcionales = faltantes.filter(tipo => {
    const info = tiposDocumentoInfo[tipo as keyof typeof tiposDocumentoInfo];
    return info && !info.esObligatorio;
  });

  const fotoActual = fotoPerfilUri && !fotosFallidas.includes(fotoPerfilUri)
    ? fotoPerfilUri
    : fotosResueltas.find(f => !fotosFallidas.includes(f)) || null;

  const aviso = avisos[0];
  const cerrarAviso = (boton?: AlertButton) => {
    setAvisos(prev => prev.slice(1));
    boton?.onPress?.();
  };
  const cancelarAviso = () => {
    if (!aviso) return;
    cerrarAviso(aviso.botones.find(b => b.style === 'cancel'));
  };

  const screenShell = (children: React.ReactNode) => (
    <FuenteMinimalContext.Provider value={inter}>
      <View style={[styles.pantalla, { paddingTop: insets.top }]} testID="gestionar-perfil-minimal">
        <StatusBar style="light" />
        <View style={styles.barra}>
          <Pressable onPress={handleBack} accessibilityRole="button" accessibilityLabel="Volver" style={({ pressed }) => [styles.volver, pressed && styles.presionado]}>
            <ChevronLeft size={22} color={MINIMAL.tinta} strokeWidth={1.8} />
          </Pressable>
          <TextoMinimal peso="medio" size={17} accessibilityRole="header" style={styles.barraTitulo}>Gestionar perfil</TextoMinimal>
          <View style={styles.volver} />
        </View>
        {children}
        <Modal visible={Boolean(aviso)} transparent animationType="fade" onRequestClose={cancelarAviso}>
          {aviso ? (
            <View style={styles.avisoFondo}>
              <View style={styles.aviso} accessibilityViewIsModal testID="gestionar-aviso">
                <TextoMinimal peso="semi" size={18}>{aviso.titulo}</TextoMinimal>
                {aviso.mensaje ? <TextoMinimal size={15} color={MINIMAL.secundario} style={styles.avisoTexto}>{aviso.mensaje}</TextoMinimal> : null}
                <View style={styles.avisoAcciones}>
                  {aviso.botones.map((b, i) => {
                    const principal = b.style !== 'cancel' && i === aviso.botones.length - 1;
                    return (
                      <Pressable
                        key={b.text || i}
                        accessibilityRole="button"
                        onPress={() => cerrarAviso(b)}
                        style={({ pressed }) => [
                          styles.avisoBoton,
                          { backgroundColor: principal ? MINIMAL.blanco : MINIMAL.elevado },
                          pressed && styles.presionado,
                        ]}
                      >
                        <TextoMinimal peso="medio" size={15} color={principal ? MINIMAL.sobreBlanco : MINIMAL.tinta}>
                          {b.text || 'Entendido'}
                        </TextoMinimal>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}
        </Modal>
      </View>
    </FuenteMinimalContext.Provider>
  );

  if (loading) {
    return screenShell(
      <View style={styles.carga} testID="gestionar-cargando">
        <ActivityIndicator color={MINIMAL.tenue} />
        <TextoMinimal size={14} color={MINIMAL.tenue}>Cargando…</TextoMinimal>
      </View>
    );
  }

  return screenShell(
    <>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.contenido,
          ancho < 360 && { paddingHorizontal: 12 },
          { paddingBottom: insets.bottom + (hasChanges && tabActiva === 'datos' ? 112 : 32) },
        ]}
      >
        <View style={styles.marco}>
          <View style={styles.fotoContenedor}>
            <Pressable
              onPress={abrirGaleriaParaFotoPerfil}
              disabled={uploadingPhoto}
              accessibilityRole="button"
              accessibilityLabel="Cambiar foto de perfil"
              testID="gestionar-cambiar-foto"
              style={({ pressed }) => pressed && styles.presionado}
            >
              <View style={styles.foto}>
                {fotoActual ? (
                  <Image
                    key={fotoActual}
                    source={{ uri: fotoActual }}
                    style={styles.imagen}
                    resizeMode="cover"
                    accessibilityLabel={'Foto de ' + nombreVisible}
                    testID="gestionar-foto"
                    onError={() => setFotosFallidas(prev => prev.includes(fotoActual) ? prev : [...prev, fotoActual])}
                  />
                ) : (
                  <TextoMinimal peso="medio" size={28} color={MINIMAL.secundario} testID="gestionar-iniciales">
                    {inicialesPerfil(nombreVisible)}
                  </TextoMinimal>
                )}
                {uploadingPhoto ? (
                  <View style={styles.fotoCarga}>
                    <ActivityIndicator size="small" color={MINIMAL.tinta} />
                  </View>
                ) : null}
              </View>
            </Pressable>
            <Pressable
              onPress={abrirGaleriaParaFotoPerfil}
              disabled={uploadingPhoto}
              accessibilityRole="button"
              accessibilityLabel="Cambiar foto"
              style={({ pressed }) => [styles.fotoTexto, pressed && styles.presionado]}
            >
              <TextoMinimal size={14} color={MINIMAL.tenue}>
                {uploadingPhoto ? 'Subiendo foto…' : 'Cambiar foto'}
              </TextoMinimal>
            </Pressable>
          </View>

          <View style={styles.tabs} accessibilityRole="tablist">
            {([
              { key: 'datos', label: 'Datos personales' },
              { key: 'documentos', label: 'Documentos' },
            ] as const).map(tab => {
              const activa = tabActiva === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setTabActiva(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activa }}
                  testID={'gestionar-tab-' + tab.key}
                  style={({ pressed }) => [styles.tab, activa && styles.tabActiva, pressed && styles.presionado]}
                >
                  <TextoMinimal peso={activa ? 'medio' : 'regular'} size={14} color={activa ? MINIMAL.tinta : MINIMAL.tenue}>
                    {tab.label}
                  </TextoMinimal>
                </Pressable>
              );
            })}
          </View>

          {tabActiva === 'datos' && (
            <View style={styles.secciones}>
              <View style={styles.seccion}>
                <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={styles.seccionTitulo}>Datos del perfil</TextoMinimal>
                <View style={styles.grupo}>
                  <View style={styles.campo}>
                    <Etiqueta>Nombre completo</Etiqueta>
                    {entrada('nombre', 'Nombre completo', 'Ingresa tu nombre completo')}
                  </View>
                  <PhoneInput
                    oscuro
                    label="Teléfono comercial"
                    value={datosPersonales.telefono}
                    onChangeText={(value) => {
                      setDatosPersonales(prev => ({ ...prev, telefono: value }));
                      setHasChanges(true);
                    }}
                  />
                  <View style={styles.campo}>
                    <Etiqueta>Descripción</Etiqueta>
                    {entrada('descripcion', 'Descripción', 'Describe tu experiencia y servicios', true)}
                  </View>

                  {estadoProveedor?.tipo_proveedor === 'mecanico' && (
                    <View style={styles.campo}>
                      <Etiqueta>Dirección</Etiqueta>
                      {entrada('direccion', 'Dirección', 'Dirección de tu base de operaciones')}
                      <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.ayuda}>
                        Los clientes te buscan por distancia. Guarda la dirección y define también el punto en el mapa.
                      </TextoMinimal>
                      <Pressable
                        style={({ pressed }) => [styles.enlace, pressed && styles.presionado]}
                        onPress={() => router.push('/actualizar-ubicacion')}
                        accessibilityRole="button"
                      >
                        <MapPin size={18} color={MINIMAL.tenue} strokeWidth={1.7} />
                        <TextoMinimal size={15} style={styles.crece}>Mi ubicación en mapa (dirección o GPS)</TextoMinimal>
                        <ChevronRight size={17} color={MINIMAL.tenue} strokeWidth={1.7} />
                      </Pressable>
                    </View>
                  )}

                  {estadoProveedor?.tipo_proveedor === 'taller' && (
                    <View>
                      <Lectura
                        etiqueta="Dirección del taller"
                        ubicacion
                        valor={
                          (estadoProveedor?.datos_proveedor as
                            | { direccion_fisica?: { direccion_completa?: string }; direccion?: string }
                            | undefined)?.direccion_fisica?.direccion_completa ||
                          (estadoProveedor?.datos_proveedor as { direccion?: string } | undefined)?.direccion ||
                          'Sin dirección registrada'
                        }
                      />
                      <Pressable
                        style={({ pressed }) => [styles.enlace, pressed && styles.presionado]}
                        onPress={() => router.push('/gestionar-taller' as never)}
                        accessibilityRole="button"
                        accessibilityLabel="Gestionar taller"
                      >
                        <TextoMinimal size={15} style={styles.crece}>Gestionar taller</TextoMinimal>
                        <ChevronRight size={17} color={MINIMAL.tenue} strokeWidth={1.7} />
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.seccion}>
                <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={styles.seccionTitulo}>Cotizaciones</TextoMinimal>
                <View style={styles.grupo}>
                  <View style={styles.campo}>
                    <Etiqueta>Políticas de cotización</Etiqueta>
                    {entrada('politicas_cotizacion', 'Políticas de cotización', 'Los precios de repuestos pueden variar si cambia disponibilidad o marca.', true)}
                    <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.ayuda}>
                      Se incluyen en cada cotización. Puedes ajustarlas antes de enviarla.
                    </TextoMinimal>
                  </View>
                  <View style={styles.campo}>
                    <Etiqueta>Vigencia de cotizaciones (días)</Etiqueta>
                    <TextInput
                      style={[styles.input, inter ? { fontFamily: MINIMAL_FUENTE.regular } : null, sinContorno as any]}
                      value={String(datosPersonales.dias_validez_cotizacion || 30)}
                      onChangeText={(value) => {
                        const digits = value.replace(/\D/g, '');
                        const n = digits
                          ? Math.min(90, Math.max(1, parseInt(digits, 10)))
                          : 30;
                        setDatosPersonales(prev => ({ ...prev, dias_validez_cotizacion: n }));
                        setHasChanges(true);
                      }}
                      placeholder="30"
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholderTextColor={MINIMAL.tenue}
                      selectionColor={MINIMAL.tinta}
                      keyboardAppearance="dark"
                      accessibilityLabel="Vigencia de cotizaciones (días)"
                      testID="gestionar-vigencia"
                    />
                    <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.ayuda}>Entre 1 y 90 días.</TextoMinimal>
                  </View>
                </View>
              </View>

              <View style={styles.seccion}>
                <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={styles.seccionTitulo}>Acceso a la cuenta</TextoMinimal>
                <View style={styles.grupo}>
                  <Lectura etiqueta="Usuario" valor={usuario?.username ? '@' + usuario.username : 'Sin usuario'} bloqueado />
                  <Lectura etiqueta="Email de acceso" valor={datosPersonales.email || 'Sin email registrado'} bloqueado />
                </View>
              </View>
            </View>
          )}

          {tabActiva === 'documentos' && (
            <View style={styles.secciones} testID="gestionar-documentos">
              {errorDocumentos ? (
                <View style={styles.grupo} testID="gestionar-error-documentos">
                  <TextoMinimal peso="medio" size={15} color={MINIMAL_ESTADO.rechazada.texto}>No se pudieron cargar los documentos</TextoMinimal>
                  <Pressable
                    onPress={() => void refreshDocumentos()}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.docBoton, { alignSelf: 'flex-start' }, pressed && styles.presionado]}
                  >
                    <TextoMinimal peso="medio" size={14}>Reintentar</TextoMinimal>
                  </Pressable>
                </View>
              ) : null}

              {saving ? (
                <View style={styles.subiendo}>
                  <ActivityIndicator size="small" color={MINIMAL.tenue} />
                  <TextoMinimal size={14} color={MINIMAL.tenue}>Subiendo documento…</TextoMinimal>
                </View>
              ) : null}

              <View style={styles.seccion}>
                <View style={styles.seccionCabecera}>
                  <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={[styles.seccionTitulo, styles.crece]}>Documentos obligatorios</TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.seccionTitulo}>
                    {obligatorios.length} de {obligatorios.length + faltantesObligatorios.length} subidos
                  </TextoMinimal>
                </View>
                <View style={styles.grupoDocs}>
                  {obligatorios.map(d => filaDocumentoSubido(d, false))}
                  {faltantesObligatorios.map(filaDocumentoFaltante)}
                  {obligatorios.length === 0 && faltantesObligatorios.length === 0 ? (
                    <View style={styles.vacio}>
                      <TextoMinimal size={14} color={MINIMAL.tenue}>Sin documentos obligatorios</TextoMinimal>
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={styles.seccion}>
                <View style={styles.seccionCabecera}>
                  <TextoMinimal peso="medio" size={14} color={MINIMAL.tenue} style={[styles.seccionTitulo, styles.crece]}>
                    {estadoProveedor?.tipo_proveedor === 'taller' ? 'Documentos del establecimiento' : 'Documentos del vehículo'}
                  </TextoMinimal>
                  <TextoMinimal size={13} color={MINIMAL.tenue} style={styles.seccionTitulo}>Opcionales</TextoMinimal>
                </View>
                <View style={styles.grupoDocs}>
                  {opcionales.length > 0
                    ? opcionales.map(d => filaDocumentoSubido(d, true))
                    : faltantesOpcionales.length > 0
                      ? faltantesOpcionales.map(filaDocumentoFaltante)
                      : (
                        <View style={styles.vacio}>
                          <TextoMinimal size={14} color={MINIMAL.tenue}>
                            {estadoProveedor?.tipo_proveedor === 'taller' ? 'Sin fotos del taller' : 'Sin fotos del vehículo'}
                          </TextoMinimal>
                        </View>
                      )}
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {hasChanges && tabActiva === 'datos' && (
        <View style={[styles.guardarContenedor, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <Pressable
            style={({ pressed }) => [styles.guardar, (saving || pressed) && styles.guardando]}
            onPress={guardarDatosPersonales}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel={saving ? 'Guardando…' : 'Guardar cambios'}
            accessibilityState={{ disabled: saving, busy: saving }}
            testID="gestionar-guardar"
          >
            {saving ? <ActivityIndicator size="small" color={MINIMAL.sobreBlanco} /> : null}
            <TextoMinimal peso="semi" size={16} color={MINIMAL.sobreBlanco}>
              {saving ? 'Guardando…' : 'Guardar cambios'}
            </TextoMinimal>
          </Pressable>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: MINIMAL.fondo },
  scroll: { flex: 1, backgroundColor: MINIMAL.fondo },
  barra: { width: '100%', maxWidth: 640, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  volver: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  barraTitulo: { flex: 1, textAlign: 'center' },
  carga: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  contenido: { paddingHorizontal: 20, paddingTop: 16 },
  marco: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  fotoContenedor: { alignItems: 'center', marginBottom: 20 },
  foto: { width: 96, height: 96, borderRadius: 48, backgroundColor: MINIMAL.elevado, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  imagen: { width: 96, height: 96, borderRadius: 48 },
  fotoCarga: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  fotoTexto: { minHeight: 44, minWidth: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: MINIMAL.tarjeta, borderRadius: 16, padding: 4, gap: 4, marginBottom: 28 },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  tabActiva: { backgroundColor: MINIMAL.accionSecundaria },
  secciones: { gap: 28 },
  seccion: { gap: 10 },
  seccionCabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  seccionTitulo: { paddingHorizontal: 6 },
  grupo: { backgroundColor: MINIMAL.tarjeta, borderRadius: 22, padding: 16, gap: 20 },
  campo: { gap: 0 },
  etiqueta: { marginBottom: 8 },
  etiquetaFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  bloqueo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { minHeight: 48, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: MINIMAL.tinta, backgroundColor: MINIMAL.elevado },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  lectura: { minHeight: 48, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#19191C' },
  ayuda: { marginTop: 8, lineHeight: 18 },
  enlace: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 2, marginTop: 4, borderRadius: 14, paddingVertical: 8 },
  crece: { flex: 1, minWidth: 0 },
  grupoDocs: { backgroundColor: MINIMAL.tarjeta, borderRadius: 22, paddingVertical: 6 },
  docFila: { paddingHorizontal: 16, paddingVertical: 14, gap: 3 },
  docFilaHorizontal: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docTitulo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 3, marginBottom: 3 },
  docNombre: { flexShrink: 1 },
  docPie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 8 },
  docBoton: { minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: MINIMAL.elevado, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  vacio: { padding: 20, alignItems: 'center' },
  subiendo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  presionado: { opacity: 0.65 },
  guardarContenedor: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: MINIMAL.fondo },
  guardar: { width: '100%', maxWidth: 600, alignSelf: 'center', minHeight: 52, borderRadius: 26, backgroundColor: MINIMAL.blanco, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  guardando: { opacity: 0.7 },
  avisoFondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  aviso: { width: '100%', maxWidth: 400, backgroundColor: MINIMAL.tarjeta, borderRadius: 24, padding: 22, gap: 10 },
  avisoTexto: { lineHeight: 22 },
  avisoAcciones: { flexDirection: 'row', gap: 10, marginTop: 12 },
  avisoBoton: { flex: 1, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
