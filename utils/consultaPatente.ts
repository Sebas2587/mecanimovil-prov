import type { ConsultaPatenteResponse } from '@/services/vehiculoService';
import { compactarPatente } from '@/services/vehiculoService';
import { cilindrajeEfectivo } from '@/utils/extraerCilindrajeDesdeTexto';
import { esErrorCuota, mensajeCuotaError } from '@/utils/cuotaError';

export type VehiculoPatenteDatos = {
  patente: string;
  marca: string;
  modelo: string;
  anio: string;
  color: string;
  vin: string;
  cilindraje: string;
  motor: string;
  tipoMotor: string;
  desdePatente: boolean;
};

export function etiquetaCombustible(raw: string): string {
  const limpio = raw.trim();
  if (!limpio) return '';
  return limpio.charAt(0).toUpperCase() + limpio.slice(1).toLowerCase();
}

/** Formatea en mayúsculas con separación automática tras el 4.º carácter (máx. 6 alfanuméricos). */
export function formatearPatenteIngreso(raw: string): string {
  const compacta = compactarPatente(raw).slice(0, 6);
  if (compacta.length > 4) {
    return `${compacta.slice(0, 4)} ${compacta.slice(4)}`;
  }
  return compacta;
}

export function mapearConsultaPatente(
  data: ConsultaPatenteResponse,
  patenteFallback: string,
): VehiculoPatenteDatos {
  return {
    patente: compactarPatente(data.patente || patenteFallback),
    marca: data.marca_nombre?.trim() || '',
    modelo: data.modelo_nombre?.trim() || '',
    anio: data.year ? String(data.year) : '',
    color: data.color?.trim() || '',
    vin: data.vin?.trim() || '',
    cilindraje: cilindrajeEfectivo(data.cilindraje, data.marca_nombre, data.modelo_nombre),
    motor: data.motor?.trim() || '',
    tipoMotor: etiquetaCombustible(data.tipo_motor || ''),
    desdePatente: true,
  };
}

export type CampoFichaVehiculo = {
  key: 'marca' | 'modelo' | 'anio' | 'cilindraje' | 'motor' | 'combustible';
  label: string;
  value: string;
};

/** Devuelve solo los campos que la API entregó con valor (sin inventar ni rellenar N/A). */
export function camposFichaVehiculo(v: VehiculoPatenteDatos): CampoFichaVehiculo[] {
  const candidatos: CampoFichaVehiculo[] = [
    { key: 'marca', label: 'Marca', value: v.marca.trim() },
    { key: 'modelo', label: 'Modelo', value: v.modelo.trim() },
    { key: 'anio', label: 'Año', value: v.anio.trim() },
    { key: 'cilindraje', label: 'Cilindrada', value: v.cilindraje.trim() },
    { key: 'motor', label: 'Motor', value: v.motor.trim() },
    { key: 'combustible', label: 'Combustible', value: v.tipoMotor.trim() },
  ];
  return candidatos.filter((c) => c.value.length > 0);
}

export function clasificarErrorPatente(err: unknown): {
  esCuota: boolean;
  mensaje: string;
} {
  if (esErrorCuota(err)) {
    return {
      esCuota: true,
      mensaje: mensajeCuotaError(
        err,
        'Necesitas una suscripción activa para consultar patentes.',
      ),
    };
  }
  const ax = err as {
    code?: string;
    message?: string;
    response?: { status?: number; data?: { error?: string; detail?: string } };
  };
  const status = ax?.response?.status;
  if (status === 404) {
    return {
      esCuota: false,
      mensaje: 'No encontramos esa patente en el registro. Puedes reintentar o ingresar los datos a mano.',
    };
  }
  if (status && status >= 500) {
    return {
      esCuota: false,
      mensaje: 'El servicio de patentes no respondió. Reintenta o completa los datos a mano.',
    };
  }
  if (
    ax?.code === 'ECONNABORTED'
    || ax?.code === 'ERR_NETWORK'
    || (typeof ax?.message === 'string' && ax.message.toLowerCase().includes('network'))
  ) {
    return {
      esCuota: false,
      mensaje: 'Sin conexión para consultar la patente. Reintenta o completa los datos a mano.',
    };
  }
  return {
    esCuota: false,
    mensaje: 'No se encontró la patente. Puedes reintentar o completar los datos a mano.',
  };
}
