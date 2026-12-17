/**
 * O `evolution-whatsapp` exige E.164 (`^\+?\d{12,15}$`, parse.ts:13) e **nao**
 * normaliza: telefone com mascara ou sem DDI e recusado com erro de validacao.
 * O cadastro da transportadora guarda `whatsapp_operacional` como o operador
 * digitou — "(11) 99999-9999" —, entao o numero passa por aqui antes do envio.
 */

/** Celular brasileiro sem DDI: 10 digitos (fixo) ou 11 (celular com 9). */
const SEM_DDI = [10, 11];

/**
 * Devolve o telefone em E.164 aceito pela Evolution, ou `null` quando o numero
 * nao da para enviar (vazio, curto demais ou longo demais). `null` existe para
 * a tela avisar o operador em vez de a funcao recusar depois.
 */
export function paraWhatsappE164(
  telefone: string | null | undefined,
): string | null {
  const digitos = (telefone ?? "").replace(/\D/g, "");
  if (SEM_DDI.includes(digitos.length)) return `55${digitos}`;
  if (digitos.length >= 12 && digitos.length <= 15) return digitos;
  return null;
}
