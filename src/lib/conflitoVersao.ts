/**
 * O PostgREST nao devolve erro quando o filtro de um UPDATE nao casa: zero
 * linhas afetadas chega igual a sucesso. Quem usa travamento otimista
 * (`.eq("version", version)`) precisa conferir o `count` antes de qualquer
 * efeito colateral — historico, toast de sucesso, callback para a tela.
 */
export const MENSAGEM_CONFLITO_VERSAO =
  "Conflito de versão — registro alterado por outro usuário, por favor recarregue";

/**
 * Sem informacao de `count` (null) nao ha o que decidir: o update nao pediu
 * `{ count: "exact" }` e a checagem e do chamador. Zero lancado.
 */
export function assertAtualizou(count: number | null | undefined): void {
  if (count === 0) throw new Error(MENSAGEM_CONFLITO_VERSAO);
}

/**
 * Versao lida por `updated_at`, para tabelas que nao tem coluna `version`
 * (`clientes`, `fornecedores`). `updated_at` nulo dos dois lados nao e conflito:
 * linha anterior ao gatilho que estampa a data.
 */
export function versaoMudou(
  versaoCarregada: string | null | undefined,
  versaoAtual: string | null | undefined,
): boolean {
  if (!versaoCarregada || !versaoAtual) return false;
  return versaoCarregada !== versaoAtual;
}

/**
 * Escrita **sem** travamento otimista que não afetou nenhuma linha.
 *
 * Mesma mecânica do `assertAtualizou`, causa diferente — e por isso mensagem
 * diferente. Em 51 tabelas de `public` as policies de UPDATE/DELETE exigem
 * `has_role(auth.uid(), 'admin')` enquanto o SELECT vale para qualquer autenticado
 * (medido no catálogo em `docs/contexto/supabase/snapshot.json`, coleta de 2026-12-06).
 * Quando o RLS esconde a linha, o UPDATE casa com zero linhas, o `error` do cliente
 * fica `null` e a tela avisa sucesso: o colaborador que não é admin salva, lê
 * "atualizado!" e nada foi gravado.
 *
 * O cliente não consegue separar as três causas possíveis de zero linha — sem
 * permissão, registro já apagado, ou filtro que não casa mais —, então a mensagem
 * nomeia as duas que o usuário pode resolver, em vez de culpar "outro usuário"
 * como a mensagem de conflito de versão faz.
 */
export class EscritaSemEfeitoError extends Error {
  constructor(acao: string) {
    super(
      `${acao}: nada foi alterado. Seu usuário pode não ter permissão para esta ação, ou o registro não existe mais. Recarregue a tela e tente de novo.`,
    );
    this.name = "EscritaSemEfeitoError";
  }
}

/**
 * Exige que a escrita tenha afetado ao menos uma linha. Use em toda ação sobre um
 * registro específico (editar, resolver, mover para a lixeira, excluir): nessas, zero
 * linha nunca é sucesso.
 *
 * Peça `{ count: "exact" }` no `update`/`delete` — igual ao travamento otimista — e
 * passe o `count` aqui. Sem `count` (null/undefined) não há o que decidir, como no
 * `assertAtualizou`.
 *
 * ```ts
 * const { error, count } = await supabase
 *   .from("alertas_custo")
 *   .delete({ count: "exact" })
 *   .eq("id", id);
 * if (error) throw error;
 * assertGravou(count, "Remover o alerta");
 * ```
 *
 * @param acao o que o usuário tentou fazer, em português e no infinitivo
 *   ("Salvar a ocorrência"); entra na mensagem que ele lê.
 */
export function assertGravou(
  count: number | null | undefined,
  acao: string,
): void {
  if (count === 0) throw new EscritaSemEfeitoError(acao);
}
