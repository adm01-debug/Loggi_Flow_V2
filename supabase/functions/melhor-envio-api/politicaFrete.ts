// E106: `melhor-envio-api` aceita o papel `user`, entao a compra de frete precisa
// passar pela politica de frete no SERVIDOR. O teto mora no banco
// (`public.corrida_teto_automatico()`, politica de frete do dono), nunca no corpo
// da request. FAIL-CLOSED: sem teto legivel, a compra nao sai.
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Teto do dono quando o banco nao responde e `corrida_teto_automatico` some do ar. */
export const TETO_PADRAO = 150;

export interface RecusaDeValor {
  error: "valor_nao_informado" | "acima_do_teto";
  message: string;
  valor: number | null;
  teto: number;
}

function numero(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Le o teto efetivo da politica de frete. O RPC e `SECURITY DEFINER` e so aceita
 * `authenticated`/`service_role`; a chamada vai com a service role porque quem
 * compra pode ser `user`, que nao tem GRANT na tabela da politica.
 */
export async function lerTetoDeFrete(
  cliente?: SupabaseClient,
): Promise<{ teto: number; origem: "banco" | "padrao" }> {
  const supabase =
    cliente ??
    createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  const { data, error } = await supabase.rpc("corrida_teto_automatico");
  const teto = numero(data);
  if (error || teto === null || teto <= 0) return { teto: TETO_PADRAO, origem: "padrao" };
  return { teto, origem: "banco" };
}

/**
 * Confere o valor de `comprarFretes` contra a politica. Devolve a recusa (403) ou
 * `null` quando a compra pode seguir.
 */
export async function conferirValorDaCompra(
  params: Record<string, unknown> | null | undefined,
  _quem: string | undefined,
  lerTeto: () => Promise<{ teto: number; origem: string }> = lerTetoDeFrete,
): Promise<RecusaDeValor | null> {
  const { teto } = await lerTeto();
  const valor = numero(params?.valor ?? params?.total ?? params?.valorTotal);
  if (valor === null) {
    return {
      error: "valor_nao_informado",
      message:
        "Informe o valor da compra para conferir a politica de frete (ate R$ " +
        teto.toFixed(2) +
        " sai direto).",
      valor: null,
      teto,
    };
  }
  if (valor <= 0) {
    return {
      error: "valor_nao_informado",
      message: "O valor da compra precisa ser maior que zero.",
      valor,
      teto,
    };
  }
  if (valor > teto) {
    return {
      error: "acima_do_teto",
      message:
        "Compra de R$ " +
        valor.toFixed(2) +
        " passa do teto de R$ " +
        teto.toFixed(2) +
        " e precisa de aprovacao de outra pessoa.",
      valor,
      teto,
    };
  }
  return null;
}
