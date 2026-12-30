import type { HorarioProveedor } from '@/services/api';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function hora(valor: string | null | undefined): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(valor ?? '').trim());
  if (!m) return '';
  return Number(m[1]) + ':' + m[2];
}

/** Resume los horarios reales del taller: «Lun a vie · 9:00 a 18:30». Vacío si no hay días activos. */
export function resumenHorarioTaller(horarios: HorarioProveedor[] | null | undefined): string {
  if (!Array.isArray(horarios)) return '';
  const porDia = new Map<number, string>();
  for (const h of horarios) {
    if (!h || h.miembro_taller != null) continue;
    const dia = Number(h.dia_semana);
    if (!Number.isInteger(dia) || dia < 0 || dia > 6) continue;
    if (!h.activo) {
      porDia.delete(dia);
      continue;
    }
    const inicio = hora(h.hora_inicio);
    const fin = hora(h.hora_fin);
    if (!inicio || !fin) continue;
    porDia.set(dia, inicio + ' a ' + fin);
  }
  if (porDia.size === 0) return '';

  const tramos: { desde: number; hasta: number; rango: string }[] = [];
  for (let d = 0; d < 7; d++) {
    const rango = porDia.get(d);
    if (!rango) continue;
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.hasta === d - 1 && ultimo.rango === rango) ultimo.hasta = d;
    else tramos.push({ desde: d, hasta: d, rango });
  }
  return tramos
    .map((t) => {
      const dias = t.desde === t.hasta
        ? DIAS[t.desde]
        : DIAS[t.desde] + (t.hasta === t.desde + 1 ? ', ' : ' a ') + DIAS[t.hasta].toLocaleLowerCase('es-CL');
      return dias + ' · ' + t.rango;
    })
    .join(' · ');
}

/** Teléfono chileno legible si viene como número; si no, el texto tal cual. */
export function telefonoLegible(valor: string | null | undefined): string {
  const texto = String(valor ?? '').trim();
  if (!texto) return '';
  const digitos = texto.replace(/\D/g, '');
  const nacional = digitos.startsWith('56') && digitos.length === 11 ? digitos.slice(2) : digitos;
  if (nacional.length === 9 && nacional.startsWith('9')) {
    return '+56 ' + nacional[0] + ' ' + nacional.slice(1, 5) + ' ' + nacional.slice(5);
  }
  return texto;
}
