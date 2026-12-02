/**
 * Comparação de fonte que não depende de formatação.
 *
 * O `lint-staged` roda prettier em todo arquivo que entra num commit, e o
 * prettier troca aspas simples por duplas e reparte chamadas longas em várias
 * linhas. Contrato que compara a fonte caractere a caractere fica vermelho por
 * reformatação — sem nenhuma mudança de comportamento. Estes contratos são
 * sobre o que o código faz, não sobre como está formatado.
 */
export const normaliza = (texto: string): string =>
  texto.replace(/['"`]/g, '"').replace(/\s+/g, " ");

/** Como `normaliza`, mas sem espaço nenhum: para conferir a forma de uma
 * chamada que o prettier pode repartir em várias linhas. */
export const semEspaco = (texto: string): string =>
  texto.replace(/['"`]/g, '"').replace(/\s+/g, "");
