import { useAuth } from '@/context/AuthContext';

/** Precios y cobros: el mecánico de equipo solo los ve con el permiso «finanzas». */
export function useVerMontos(): boolean {
  const { esMecanicoEquipo, puede } = useAuth();
  return !esMecanicoEquipo || puede('finanzas');
}
