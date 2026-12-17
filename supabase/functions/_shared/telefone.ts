/**
 * Validação de telefone brasileiro usada antes de disparar WhatsApp ao cliente.
 * Módulo puro para ser testável no vitest (o `index.ts` da function importa
 * `https://deno.land/...` e não pode ser importado fora do runtime Deno).
 */

/** Só dígitos, DDD e número; 10 ou 11 dígitos = telefone brasileiro válido. */
export function telefoneValido(telefone: string | null | undefined): boolean {
  const digitos = String(telefone ?? "").replace(/\D/g, "");
  const semPais = digitos.startsWith("55") ? digitos.slice(2) : digitos;
  return semPais.length === 10 || semPais.length === 11;
}
