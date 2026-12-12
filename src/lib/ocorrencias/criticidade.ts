/**
 * Etapa 059 — ocorrência crítica.
 *
 * Extravio, avaria e devolução não podem esperar na fila como uma tentativa
 * comum de entrega. O gateway grava a marca em `ocorrencias.acao_tomada`
 * (não existe coluna de severidade sem DDL) e a lista de ocorrências usa este
 * predicado para destacar o item.
 */
export const MARCA_CRITICA = "ALERTA CRÍTICO";

export function ehCritica(acaoTomada: string | null | undefined): boolean {
  if (!acaoTomada) return false;
  return acaoTomada.startsWith(MARCA_CRITICA);
}
