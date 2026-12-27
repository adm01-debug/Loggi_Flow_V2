/**
 * E146: responsável por ocorrência.
 *
 * A listagem usa `select("*")`: a chave `responsavel_id` só vem quando a coluna
 * existe no banco. Sem a migration aplicada a tela segue como antes e avisa.
 */
export function temColunaResponsavel(ocorrencia: object): boolean {
  return "responsavel_id" in ocorrencia;
}

/**
 * Nome a mostrar. Só admin lê o perfil dos outros (RLS de `profiles`); para os
 * demais o responsável alheio aparece sem nome.
 */
export function rotuloDoResponsavel(
  responsavelId: string | null | undefined,
  usuarioId: string | null | undefined,
  nomes: ReadonlyMap<string, string>,
): string | null {
  if (!responsavelId) return null;
  if (responsavelId === usuarioId) return "Você";
  return nomes.get(responsavelId) ?? "Outra pessoa da equipe";
}
