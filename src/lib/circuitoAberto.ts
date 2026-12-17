/**
 * Circuito aberto das integrações (ficha 07-10).
 *
 * As edge functions `lalamove-api`, `lalamove-tracking`, `melhor-envio-api` e
 * `evolution-whatsapp` devolvem `{ circuitOpen: true }` com **status 200** quando
 * o breaker está aberto (muitas falhas seguidas na API da transportadora). Como o
 * status é 200, `supabase.functions.invoke` não devolve `error`: sem a checagem
 * abaixo o hook tratava a resposta como sucesso e a tela mostrava lista vazia,
 * "nenhuma cotação" ou um zero — sem dizer que a integração está suspensa.
 *
 * O ADR `docs/adr/0005-resilience-circuit-breakers.md` promete essa mensagem ao
 * usuário; esta função é o que a torna verdade.
 */
export const MENSAGEM_CIRCUITO_ABERTO =
  "temporariamente indisponível (muitas falhas seguidas na integração). Tente de novo em alguns minutos.";

/** Lança com mensagem de usuário quando a edge sinalizou breaker aberto. */
export function assertCircuitoFechado(dados: unknown, servico: string): void {
  if (
    dados &&
    typeof dados === "object" &&
    (dados as { circuitOpen?: unknown }).circuitOpen
  ) {
    throw new Error(`${servico} ${MENSAGEM_CIRCUITO_ABERTO}`);
  }
}
