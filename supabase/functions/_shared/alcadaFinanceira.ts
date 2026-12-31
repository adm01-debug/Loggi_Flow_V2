// E106: compra e cancelamento de corrida paga exigem alçada financeira,
// conferida no servidor pela mesma RPC que as policies do banco usam.
import { createClient } from "npm:@supabase/supabase-js@2";
import type { AuthClaims } from "./auth.ts";
import { log } from "./logger.ts";

export const MENSAGEM_SEM_ALCADA =
  "Pedido pago na Lalamove exige alçada financeira. Peça a um administrador.";

/**
 * `service_role` é chamada interna e passa: quem repassa pedido de pessoa (o
 * `carrier-gateway`) confere a alçada dela antes. Erro de leitura é recusa.
 */
export async function temAlcadaFinanceira(claims: AuthClaims): Promise<boolean> {
  if (claims.role === "service_role") return true;
  if (!claims.sub) return false;
  const url = Deno.env.get("SUPABASE_URL");
  const chave = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !chave) return false;
  try {
    const supabase = createClient(url, chave, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await supabase.rpc("tem_alcada_financeira", {
      _user_id: claims.sub,
    });
    if (error) {
      log.error("alcada financeira: falha ao conferir", { erro: error.message });
      return false;
    }
    return data === true;
  } catch (erro) {
    log.error("alcada financeira: falha ao conferir", {
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    return false;
  }
}
