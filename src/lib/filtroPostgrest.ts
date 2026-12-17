/**
 * Monta o filtro `.or()` do PostgREST com o termo entre aspas duplas
 * (escapando `\` e `"`): vírgula, parêntese e ponto do texto digitado
 * passam a ser literais e não quebram nem alteram o filtro.
 */
export function ilikeOr(campos: string[], termo: string) {
  const valor = `"%${termo.replace(/[\\"]/g, "\\$&")}%"`;
  return campos.map((campo) => `${campo}.ilike.${valor}`).join(",");
}
