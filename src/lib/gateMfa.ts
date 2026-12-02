/**
 * Decisão do portão de 2FA (ficha 07-01).
 *
 * O Supabase expõe dois níveis na sessão: `currentLevel` (o que a sessão tem
 * agora) e `nextLevel` (o que ela **deveria** ter, dado os fatores verificados
 * da conta). `nextLevel === "aal2"` com `currentLevel === "aal1"` significa
 * exatamente isto: a conta tem 2FA configurado e esta sessão ainda não passou
 * pelo segundo fator.
 *
 * Antes desta função, nada no app olhava esses níveis depois do login:
 * `src/pages/Auth.tsx` tinha um `useEffect` que navegava para `/` assim que a
 * sessão existia — ou seja, a sessão AAL1 entrava no sistema antes de o
 * `MFAVerify` renderizar — e `ProtectedRoute` nunca consultava o nível. O 2FA
 * existia na tela de configuração e não era exigido em nenhum lugar.
 */
export type NivelAal = "aal1" | "aal2" | null | undefined;

export type DecisaoGateMfa =
  /** Sessão no nível que a conta exige: segue. */
  | "liberado"
  /** Conta tem fator verificado e a sessão está em AAL1: exigir o código. */
  | "exigir_segundo_fator"
  /** Não foi possível saber o nível: nem libera nem tranca — pede nova tentativa. */
  | "indeterminado";

export function decidirGateMfa(entrada: {
  currentLevel: NivelAal;
  nextLevel: NivelAal;
  erro?: unknown;
}): DecisaoGateMfa {
  if (entrada.erro) return "indeterminado";
  const { currentLevel, nextLevel } = entrada;
  // Sem resposta do servidor não se afirma nada: a saída silenciosa que havia
  // aqui (tratar falha como "sem 2FA") deixava passar sessão AAL1 sempre que a
  // consulta falhasse — inclusive quando falhar é fácil de provocar.
  if (!currentLevel || !nextLevel) return "indeterminado";
  if (currentLevel === "aal1" && nextLevel === "aal2") {
    return "exigir_segundo_fator";
  }
  return "liberado";
}

/**
 * Segunda passada, quando a primeira ficou `indeterminado`: a lista de fatores
 * da conta vem do servidor e desempata.
 *
 * Isto existe para que "não deu para saber o nível" **não** signifique nem
 * liberar todo mundo (a saída silenciosa anterior) nem trancar todo mundo (que
 * seria uma queda de produção se o nível vier nulo por outro motivo).
 */
export function decidirPorFatores(entrada: {
  temFatorVerificado: boolean | null;
  erro?: unknown;
}): DecisaoGateMfa {
  if (entrada.erro || entrada.temFatorVerificado === null) {
    // Nem o nível nem a lista de fatores responderam: não se afirma nada, e não
    // se libera. A tela oferece tentar de novo ou sair.
    return "indeterminado";
  }
  return entrada.temFatorVerificado ? "exigir_segundo_fator" : "liberado";
}
