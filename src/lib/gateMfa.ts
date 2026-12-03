/**
 * O que este portão é — e o que ele NÃO é.
 *
 * É **experiência**: pedir o código de 2FA ao usuário legítimo que acabou de
 * entrar com a senha. Não é, e não pode ser vendido como, controle de
 * segurança — ele não barra atacante.
 *
 * Medido no banco oficial `jvfhclubfpxrtrrazrgr` em 2026-12-02: 306 policies em
 * `public` e 16 em `storage`, NENHUMA olha `aal`; 108 funções em `public`,
 * nenhuma com `aal`; `grep -rn aal supabase/migrations/` = 0 ocorrências. Um
 * access token `aal1` carrega `role=authenticated` e `sub`, logo satisfaz
 * exatamente as mesmas policies que um `aal2`. E quem tem a senha obtém esse
 * token direto em `/auth/v1/token?grant_type=password` com a anon key (que é
 * pública, vai no bundle), sem nunca tocar nesta tela.
 *
 * A barreira de verdade é exigir `aal2` nas policies: é DDL em produção, e
 * decisão do dono (ficha `docs/pendencias/07-01-mfa-2fa.md`, item 3). Enquanto
 * ela não existir, este arquivo decide fluxo de TELA, não acesso a DADO. É por
 * isso que dúvida de rede aqui libera a navegação em vez de trancar (ver
 * `falha_transitoria`): travar o app não protegeria nada que o token já não
 * entregue — só tiraria o acesso de quem está trabalhando.
 */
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
  /**
   * O servidor **afirmou** que esta sessão precisa elevar, mas não deu para
   * obter o fator com que pedir o código: bloqueia e oferece nova tentativa.
   */
  | "indeterminado"
  /**
   * Não se falou com o servidor: nada foi afirmado sobre 2FA. Não libera por
   * omissão (era a saída silenciosa) e também não tranca — falha de rede em
   * quem já está autenticado não pode virar bloqueio de acesso.
   */
  | "falha_transitoria";

export function decidirGateMfa(entrada: {
  currentLevel: NivelAal;
  nextLevel: NivelAal;
  erro?: unknown;
}): DecisaoGateMfa {
  // Sem resposta do servidor não se afirma nada: nem "sem 2FA" (a saída
  // silenciosa que havia aqui deixava passar sessão AAL1 sempre que a consulta
  // falhasse) nem "precisa de 2FA" (trancaria quem só perdeu a rede). Quem
  // recebe decide, e só depois de tentar desempatar.
  if (entrada.erro) return "falha_transitoria";
  const { currentLevel, nextLevel } = entrada;
  if (!currentLevel || !nextLevel) return "falha_transitoria";
  if (currentLevel === "aal1" && nextLevel === "aal2") {
    return "exigir_segundo_fator";
  }
  return "liberado";
}

/**
 * Segunda passada, quando a primeira ficou `falha_transitoria`: a lista de
 * fatores da conta vem do servidor e desempata.
 *
 * Isto existe para que "não deu para saber o nível" **não** signifique nem
 * liberar todo mundo (a saída silenciosa anterior) nem trancar todo mundo (que
 * seria uma queda de produção — e foi: numa base onde ninguém tem 2FA, o único
 * efeito do portão era trancar quem não tem 2FA).
 */
export function decidirPorFatores(entrada: {
  temFatorVerificado: boolean | null;
  erro?: unknown;
}): DecisaoGateMfa {
  if (entrada.erro || entrada.temFatorVerificado === null) {
    // Nem o nível nem a lista de fatores responderam: continua sem evidência
    // nenhuma de 2FA, e falta de evidência não é motivo para tirar o acesso de
    // uma sessão já autenticada.
    return "falha_transitoria";
  }
  return entrada.temFatorVerificado ? "exigir_segundo_fator" : "liberado";
}

/**
 * Identidade da sessão para efeito do portão, lida do access token.
 *
 * Não é detalhe de cache: é o que impede uma decisão de valer para a sessão
 * errada. O claim `session_id` é a linha de `auth.sessions` — muda a cada login
 * novo e sobrevive ao refresh do token (que acontece a cada ~1h). O `aal` entra
 * junto porque verificar o segundo fator eleva a sessão aal1→aal2 **no lugar**,
 * sem trocar o `session_id`: com ele na chave, a elevação por si só reavalia o
 * portão.
 *
 * Por que não `user.id`: é o MESMO depois de logout+login na mesma aba, e era
 * por aí que a sessão AAL1 nova herdava o "liberado" da sessão anterior (SPA, o
 * logout não recarrega a página). Por que não o token inteiro: muda a cada
 * refresh e faria o portão reavaliar sem motivo.
 *
 * Token ausente ou ilegível devolve o próprio token (ou ""): reavaliar a cada
 * refresh é mais caro, nunca mais frouxo — nenhuma saída aqui reaproveita a
 * decisão de outra sessão.
 */
export function idDaSessaoDoToken(
  accessToken: string | null | undefined,
): string {
  if (!accessToken) return "";
  const corpo = accessToken.split(".")[1];
  if (!corpo) return accessToken;
  try {
    const base64 = corpo.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    ) as { session_id?: unknown; aal?: unknown };
    if (typeof claims.session_id !== "string" || !claims.session_id) {
      return accessToken;
    }
    const aal = typeof claims.aal === "string" ? claims.aal : "";
    return `${claims.session_id}:${aal}`;
  } catch {
    return accessToken;
  }
}
