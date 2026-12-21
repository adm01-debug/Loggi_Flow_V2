/**
 * Fator de cubagem da Rodonaves: o divisor kg/m³ que decide o peso taxável
 * (o maior entre peso declarado e `volume × fator`).
 *
 * O gateway `peso-cubado` da RTE responde 403 com o JWT da operação
 * (`isMaster=N`), então o fator sai sempre do fallback local. Até a etapa 015
 * esse fallback era a constante 300 chumbada no código: a tela mostrava peso
 * taxável com o divisor padrão de mercado, não com o contratado, e a diferença
 * só aparecia na fatura. A fonte passa a ser `transportadoras.fator_cubagem`,
 * coluna criada na etapa 015 exatamente para isso.
 *
 * Puro de propósito (sem `Deno`, sem cliente Supabase): o vitest importa direto.
 */

/** Padrão de mercado, usado só quando a transportadora não tem o seu cadastrado. */
export const FATOR_CUBAGEM_PADRAO = 300;

/**
 * Fator cadastrado, ou `null` quando não há um utilizável. Aceita número ou
 * texto (o PostgREST devolve `NUMERIC` como string) e recusa zero, negativo e
 * lixo: configuração errada no banco não pode virar peso taxável absurdo — cai
 * no padrão de mercado, que é o comportamento anterior.
 */
export function fatorCubagemCadastrado(bruto: unknown): number | null {
  if (bruto === null || bruto === undefined || bruto === "") return null;
  const valor =
    typeof bruto === "number" ? bruto : Number(String(bruto).replace(",", "."));
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

/** Fator que a cotação usa: o cadastrado quando existe, senão o de mercado. */
export function fatorCubagemEfetivo(cadastrado: number | null): number {
  return cadastrado ?? FATOR_CUBAGEM_PADRAO;
}

/**
 * Explicação que acompanha o resultado. O operador precisa saber de onde veio o
 * divisor: com fator de mercado o valor é estimativa e exige conferência antes
 * de faturar; com o cadastrado, é o do contrato.
 */
export function notaDoFatorCubagem(cadastrado: number | null): string {
  if (cadastrado === null) {
    return `peso-cubado responde 403: aplicado o fator padrão de mercado ${FATOR_CUBAGEM_PADRAO} kg/m³, porque a Rodonaves não tem fator de cubagem cadastrado em transportadoras.fator_cubagem; confirme antes de faturar.`;
  }
  return `peso-cubado responde 403: aplicado o fator ${cadastrado} kg/m³ cadastrado para a Rodonaves em transportadoras.fator_cubagem.`;
}
