import { getAPI } from '@/services/api';
import { setItem } from '@/utils/authStorage';

export interface SolicitarCodigoResponse {
  detail: string;
  expira_en_segundos: number;
}

export interface VerificarCodigoResponse {
  token: string;
  user: {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    telefono?: string;
    direccion?: string;
    foto_perfil?: string | null;
    es_mecanico: boolean;
    tipo_proveedor?: 'taller' | 'mecanico';
    rol_taller?: 'mandante' | 'supervisor' | 'mecanico';
    taller_id?: number | null;
    miembro_id?: number | null;
    permisos?: Record<string, boolean> | null;
  };
  requiere_consentimiento?: boolean;
  version_documento_legal?: string;
}

export async function solicitarCodigoCorreo(email: string): Promise<SolicitarCodigoResponse> {
  const api = await getAPI();
  const res = await api.post('/usuarios/login-codigo/solicitar/', {
    email: email.trim().toLowerCase(),
  });
  return res.data;
}

export async function verificarCodigoCorreo(
  email: string,
  codigo: string,
  aceptaTerminos = false,
): Promise<VerificarCodigoResponse> {
  const api = await getAPI();
  const res = await api.post('/usuarios/login-codigo/verificar/', {
    email: email.trim().toLowerCase(),
    codigo: codigo.trim(),
    acepta_terminos: aceptaTerminos,
  });
  const data = res.data as VerificarCodigoResponse;
  if (data?.token && data?.user) {
    await setItem('authToken', data.token);
    await setItem('userData', JSON.stringify(data.user));
  }
  return data;
}
