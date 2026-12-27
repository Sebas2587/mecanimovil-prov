import { Linking, Platform } from 'react-native';

export function construirUrlWhatsapp(telefono: string, texto: string): string {
  const digits = telefono.replace(/\D/g, '');
  const normalizado = digits.length === 9 && digits.startsWith('9') ? `56${digits}` : digits;
  return `https://wa.me/${normalizado}?text=${encodeURIComponent(texto)}`;
}

export function abrirUrlExterna(url: string): void {
  if (!url) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.open === 'function') {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (opened) return;
  }
  void Linking.openURL(url);
}

export function abrirWhatsapp(telefono: string, texto: string): void {
  if (!telefono.trim()) return;
  abrirUrlExterna(construirUrlWhatsapp(telefono, texto));
}
