type Foto = string | null | undefined;

/** Mismos campos y prioridad que el perfil clásico: mecánico, taller y usuario. */
export function candidatasFotoPerfil(p: {
  esMecanico: boolean;
  fotoMecanico?: Foto;
  fotoTaller?: Foto;
  fotoUsuario?: Foto;
}): string[] {
  const lista = [p.esMecanico ? p.fotoMecanico : null, p.fotoTaller, p.fotoUsuario];
  const limpias = lista
    .filter((f): f is string => typeof f === 'string')
    .map((f) => f.trim())
    .filter(Boolean);
  return [...new Set(limpias)];
}

export function esFotoAbsoluta(foto: string): boolean {
  return /^(https?:|data:|blob:|file:|content:|ph:|assets-library:)/i.test(foto) || foto.startsWith('//');
}

export function resolverFotoPerfil(foto: string | null | undefined, mediaBase: string | null | undefined): string | null {
  const raw = (foto || '').trim();
  if (!raw) return null;
  if (raw.startsWith('//')) return 'https:' + raw;
  if (esFotoAbsoluta(raw)) return raw;
  if (!mediaBase) return null;
  return mediaBase.replace(/\/+$/, '') + '/' + raw.replace(/^\/+/, '');
}

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'da', 'do']);

export function inicialesPerfil(nombre: string): string {
  const todas = String(nombre || '').trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (todas.length === 0) return '?';
  const utiles = todas.filter((w) => !CONECTORES.has(w.toLocaleLowerCase('es-CL')));
  const palabras = utiles.length > 0 ? utiles : todas;
  const letra = (w: string) => (w.match(/[\p{L}\p{N}]/u)?.[0] || '');
  const primera = letra(palabras[0]);
  const ultima = palabras.length > 1 ? letra(palabras[palabras.length - 1]) : '';
  return (primera + ultima).toLocaleUpperCase('es-CL');
}
