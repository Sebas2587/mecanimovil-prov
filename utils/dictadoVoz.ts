import { Platform } from 'react-native';

export type ModoDictado = 'speech' | 'media_recorder' | 'none';

export type SpeechChunk = { isFinal?: boolean; 0?: { transcript?: string } };
export type SpeechResult = { results: ArrayLike<SpeechChunk> };
export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechResult) => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type WindowConVoz = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  MediaRecorder?: typeof MediaRecorder;
};

export function esNavegadorIos(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /iPad|iPhone|iPod/i.test(ua);
}

export function soportaMediaRecorderWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const w = window as WindowConVoz;
  return Boolean(
    typeof w.MediaRecorder !== 'undefined'
    && navigator.mediaDevices
    && typeof navigator.mediaDevices.getUserMedia === 'function',
  );
}

export function soportaSpeechRecognitionWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const w = window as WindowConVoz;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/**
 * En iOS (Safari y Chrome sobre WKWebView), MediaRecorder + transcripción en backend
 * es mucho más fiable que webkitSpeechRecognition (ausente en Chrome iOS).
 */
export function detectarModoDictadoWeb(userAgent?: string): ModoDictado {
  if (Platform.OS !== 'web') return 'none';
  const ios = esNavegadorIos(userAgent);
  const tieneRecorder = soportaMediaRecorderWeb();
  const tieneSpeech = soportaSpeechRecognitionWeb();
  if (ios) {
    if (tieneRecorder) return 'media_recorder';
    if (tieneSpeech) return 'speech';
    return 'none';
  }
  if (tieneSpeech) return 'speech';
  if (tieneRecorder) return 'media_recorder';
  return 'none';
}

export function elegirMimeAudioGrabacion(): string {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return 'audio/webm';
  }
  const candidatos = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidatos) {
    try {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // continuar
    }
  }
  return 'audio/webm';
}

export function crearReconocimientoSpeech(): SpeechRecognitionLike | null {
  if (!soportaSpeechRecognitionWeb()) return null;
  const w = window as WindowConVoz;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = 'es-CL';
  rec.interimResults = true;
  rec.continuous = false;
  return rec;
}

export function mensajeErrorMicrofono(error: unknown): string {
  const name = (error as { name?: string; error?: string } | null)?.name
    || (error as { error?: string } | null)?.error
    || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'not-allowed') {
    return 'Permite el acceso al micrófono en tu navegador para dictar.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'audio-capture') {
    return 'No se detectó un micrófono disponible en este dispositivo.';
  }
  if (name === 'no-speech') {
    return 'No se detectó voz. Intenta hablar más cerca del micrófono.';
  }
  if (name === 'service-not-allowed') {
    return 'El navegador bloqueó el reconocimiento de voz. Intenta de nuevo o escribe el servicio.';
  }
  return 'No se pudo iniciar el dictado por voz. Puedes escribir el servicio directamente.';
}

export const MENSAJE_DICTADO_NO_SOPORTADO =
  'Tu navegador no soporta dictado por voz. Escribe el servicio manualmente.';
