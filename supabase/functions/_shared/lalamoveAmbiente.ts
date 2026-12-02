/**
 * Ambiente da Lalamove: decisão do **servidor**, nunca do corpo da requisição.
 *
 * `lalamove-tracking` lia `useSandbox` do corpo com **padrão `true`** (`index.ts:48,96`)
 * e o hook do front mandava `true` por padrão (`useLalamoveTracking.tsx`): o
 * rastreio em produção falava com `rest.sandbox.lalamove.com` sem ninguém ter
 * escolhido isso — ou seja, mostrava posição de motorista de um ambiente de teste.
 *
 * Mesma regra já aplicada ao Melhor Envio (`melhor-envio-api/ambiente.ts`, etapa 008):
 * **produção sempre**, exceto com `LALAMOVE_SANDBOX=true` **e** fora do projeto de
 * produção — a trava impede que um ambiente de teste bata na conta real, e impede
 * que a produção caia no sandbox por descuido.
 *
 * Ficha: docs/pendencias/05-02-lalamove.md
 */
export const PRODUCTION_PROJECT_REF = "jvfhclubfpxrtrrazrgr";

export type LalamoveAmbiente = "producao" | "sandbox";

export interface LalamoveAmbienteEntrada {
  sandbox?: string | null;
  supabaseUrl?: string | null;
}

export function resolveLalamoveAmbiente(
  entrada: LalamoveAmbienteEntrada,
): LalamoveAmbiente {
  if (
    String(entrada.sandbox ?? "")
      .trim()
      .toLowerCase() !== "true"
  ) {
    return "producao";
  }
  if (
    String(entrada.supabaseUrl ?? "")
      .toLowerCase()
      .includes(PRODUCTION_PROJECT_REF)
  ) {
    return "producao";
  }
  return "sandbox";
}
