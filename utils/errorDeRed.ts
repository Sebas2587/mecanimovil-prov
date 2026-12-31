/** True si la petición falló por falta de red (sin respuesta del servidor). */
export function esErrorDeRed(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { response?: unknown; code?: string; message?: string; name?: string };
  if (e.response) return false;
  const texto = `${e.code ?? ''} ${e.message ?? ''} ${e.name ?? ''}`.toLowerCase();
  return /network|err_internet|econn|timeout|econnaborted|failed to fetch/.test(texto);
}
