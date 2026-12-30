import { Platform } from 'react-native';

export type ModoDictado = 'speech' | 'teclado_ios' | 'none';

export type SpeechChunk = { isFinal?: boolean; 0?: { transcript?: string } };
export type SpeechResult = { resultIndex?: number; results: ArrayLike<SpeechChunk> };
export type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onresult: ((event: SpeechResult) => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
};

type AudioContextCtor = new (contextOptions?: AudioContextOptions) => AudioContext;

type WindowConVoz = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  AudioContext?: AudioContextCtor;
  webkitAudioContext?: AudioContextCtor;
};

export const CANTIDAD_BARRAS_VOZ = 7;
const UMBRAL_SILENCIO_RMS = 0.015;

export function esNavegadorIos(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /iPad|iPhone|iPod/i.test(ua);
}

/**
 * Chrome (CriOS), Firefox (FxiOS), Edge (EdgiOS) y Opera (OPiOS) en iOS corren sobre WKWebView:
 * exponen window.webkitSpeechRecognition pero lanzan 'service-not-allowed' al iniciar
 * (WebKit bug 239816). No generan resultados en vivo.
 */
export function esChromeONavegadorWkWebViewIos(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return esNavegadorIos(ua) && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

export function esPwaStandaloneIos(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

export function obtenerAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as WindowConVoz;
  return w.AudioContext || w.webkitAudioContext || null;
}

export function soportaSpeechRecognitionWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const w = window as WindowConVoz;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function soportaMedidorVolumenWeb(userAgent?: string): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  // En iOS, abrir getUserMedia a la vez que webkitSpeechRecognition compite por AVAudioSession
  // e interrumpe el reconocimiento de voz (audio-capture / Source is muted). El texto tiene prioridad.
  if (esNavegadorIos(userAgent)) return false;
  return Boolean(
    navigator.mediaDevices
    && typeof navigator.mediaDevices.getUserMedia === 'function'
    && obtenerAudioContextCtor(),
  );
}

/**
 * Dictado 100% gratuito sin costo por uso:
 * - Chrome en iPhone (y navegadores WKWebView en iOS): pasa directo al dictado nativo del teclado
 *   enfocando el campo dentro del mismo toque (WebKit bug 239816 bloquea Web Speech en WKWebView).
 * - Safari en iPhone y PWA iOS: intenta webkitSpeechRecognition en vivo (sin getUserMedia paralelo
 *   para no interrumpir el reconocimiento) con detección en ejecución y caída rápida al teclado iOS.
 * - Chrome en Android y Escritorio (Chrome/Edge): SpeechRecognition nativo con parciales +
 *   ondas de volumen real vía AnalyserNode.
 */
export function detectarModoDictadoWeb(userAgent?: string): ModoDictado {
  if (Platform.OS !== 'web') return 'none';
  if (esChromeONavegadorWkWebViewIos(userAgent)) {
    return 'teclado_ios';
  }
  if (soportaSpeechRecognitionWeb()) {
    return 'speech';
  }
  if (esNavegadorIos(userAgent)) {
    return 'teclado_ios';
  }
  return 'none';
}

export function crearReconocimientoSpeech(userAgent?: string): SpeechRecognitionLike | null {
  if (!soportaSpeechRecognitionWeb()) return null;
  const w = window as WindowConVoz;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = 'es-CL';
  rec.interimResults = true;
  // En iOS Safari continuous=false es más estable y evita duplicaciones; en Android/escritorio continuous=true.
  rec.continuous = !esNavegadorIos(userAgent);
  return rec;
}

/**
 * Combina lo escrito a mano antes de dictar con el texto confirmado y el parcial en vivo.
 * Conserva siempre el texto previo y evita dobles espacios.
 */
export function combinarTextoDictado(
  base: string,
  finalConfirmado: string,
  parcial: string,
): string {
  return [base.trim(), finalConfirmado.trim(), parcial.trim()]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extraerTextoSpeechEvent(event: SpeechResult): { final: string; parcial: string } {
  let final = '';
  let parcial = '';
  for (let i = 0; i < event.results.length; i += 1) {
    const pieza = (event.results[i]?.[0]?.transcript ?? '').trim();
    if (!pieza) continue;
    if (event.results[i]?.isFinal) {
      final = final ? `${final} ${pieza}` : pieza;
    } else {
      parcial = parcial ? `${parcial} ${pieza}` : pieza;
    }
  }
  return { final, parcial };
}

/**
 * Calcula niveles reales por barra [0..1] desde un AnalyserNode.
 * En silencio (RMS < umbral) devuelve todos 0 para que las ondas queden casi quietas.
 */
export function calcularNivelesDesdeAnalyser(
  analyser: Pick<AnalyserNode, 'fftSize' | 'frequencyBinCount' | 'getByteTimeDomainData' | 'getByteFrequencyData'>,
  barras = CANTIDAD_BARRAS_VOZ,
): number[] {
  const tiempo = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(tiempo);
  let suma = 0;
  for (let i = 0; i < tiempo.length; i += 1) {
    const v = (tiempo[i] - 128) / 128;
    suma += v * v;
  }
  const rms = Math.sqrt(suma / Math.max(1, tiempo.length));
  if (rms < UMBRAL_SILENCIO_RMS) {
    return Array(barras).fill(0);
  }

  const freq = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(freq);
  const usable = Math.max(barras, Math.floor(freq.length * 0.35));
  const paso = Math.max(1, Math.floor(usable / barras));
  const niveles: number[] = [];
  for (let b = 0; b < barras; b += 1) {
    const ini = b * paso;
    const fin = Math.min(usable, ini + paso);
    let prom = 0;
    for (let i = ini; i < fin; i += 1) prom += freq[i];
    prom /= Math.max(1, fin - ini) * 255;
    const combinado = Math.min(1, Math.max(0, prom * 1.15 + rms * 0.65));
    niveles.push(Number(combinado.toFixed(3)));
  }
  return niveles;
}

/**
 * Abre el micrófono solo para medir volumen real (Android/escritorio) y libera todo al detener.
 * Devuelve una función async que retorna un cleanup para detener tracks y cerrar AudioContext.
 */
export async function iniciarMedidorVolumenMicrofono(
  onNiveles: (niveles: number[]) => void,
  barras = CANTIDAD_BARRAS_VOZ,
): Promise<(() => void) | null> {
  if (!soportaMedidorVolumenWeb()) return null;
  const Ctor = obtenerAudioContextCtor();
  if (!Ctor) return null;

  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let rafId: number | null = null;
  let cerrado = false;

  const limpiar = () => {
    if (cerrado) return;
    cerrado = true;
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    try { source?.disconnect(); } catch { /* ignorar */ }
    try { analyser?.disconnect(); } catch { /* ignorar */ }
    try { stream?.getTracks().forEach((t) => t.stop()); } catch { /* ignorar */ }
    try { if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {}); } catch { /* ignorar */ }
    stream = null;
    source = null;
    analyser = null;
    ctx = null;
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (cerrado) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    ctx = new Ctor();
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx.resume().catch(() => {});
    }
    source = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    source.connect(analyser);

    let ultimoTick = 0;
    const loop = (ts: number) => {
      if (cerrado || !analyser) return;
      if (ts - ultimoTick >= 55) {
        ultimoTick = ts;
        onNiveles(calcularNivelesDesdeAnalyser(analyser, barras));
      }
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(loop);
      }
    };
    onNiveles(Array(barras).fill(0));
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(loop);
    }
    return limpiar;
  } catch {
    limpiar();
    return null;
  }
}

export function mensajeErrorMicrofono(error: unknown): string {
  const name = (error as { name?: string; error?: string } | null)?.name
    || (error as { error?: string } | null)?.error
    || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'not-allowed') {
    return 'Permite el acceso al micrófono en tu navegador para dictar.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'audio-capture') {
    return 'No se pudo acceder al micrófono. Puedes usar el micrófono del teclado o escribir.';
  }
  if (name === 'no-speech') {
    return 'No se detectó voz. Intenta hablar más cerca del micrófono.';
  }
  if (name === 'network') {
    return 'Se cortó la conexión del dictado. Se conservó lo que ya alcanzaste a dictar.';
  }
  if (name === 'service-not-allowed') {
    return 'Este navegador bloquea el dictado web. Usa el micrófono del teclado para dictar en vivo.';
  }
  return 'No se pudo iniciar el dictado por voz. Puedes escribir el servicio directamente.';
}

export const MENSAJE_DICTADO_NO_SOPORTADO =
  'Tu navegador no soporta dictado por voz en vivo. Escribe el servicio manualmente.';

export const MENSAJE_DICTADO_TECLADO_IOS =
  'Toca el micrófono del teclado de tu iPhone para dictar en vivo (escribe al instante, sin ondas en pantalla).';
