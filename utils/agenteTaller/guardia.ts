/**
 * Resguardo para servidores sin confirmación explícita: solo se les reenvían
 * consultas y borradores de cotización. Todo lo que podría escribir o contactar
 * a alguien se queda en el teléfono.
 */
const plano = (texto: string) => texto
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[¿¡]/g, '')
  .trim();

const CONSULTA = /^(que|cuant[oa]s?|cual(es)?|quien(es)?|como|cuando|donde|hay|tengo|muestra(me)?|lista(me)?|dime|ver|resumen|cotiza(me|r)?|(arma|realiza|haz)(me)? una cotizacion)\b/;
const EFECTO = /\b(crea\w*|agrega\w*|anad\w*|registr\w*|alta|modific\w*|cambi[ae]\w*|actualiz\w*|sube\w*|subir|baja\w*|pausa\w*|activ[ae]\w*|desactiv\w*|habilit\w*|deja\w*|pon(er|le|me|lo|la)?|envia(r|le|la|lo)?|manda\w*|escrib[ei](r|le)\w*|escribele|respond[ae](r|le)?|contesta\w*|avisa\w*|dile|agendar|agendame|agendalo|empie[zc]\w*|anota\w*|cobra|cobrar|elimina\w*|borra\w*)\b/;

export function soloConsulta(texto: string): boolean {
  const t = plano(texto);
  return CONSULTA.test(t) && !EFECTO.test(t);
}
