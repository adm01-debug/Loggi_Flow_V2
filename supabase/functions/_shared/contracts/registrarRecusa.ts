/**
 * Etapa 123: grava a recusa de contrato por campo para o painel /webhooks.
 *
 * O webhook malformado do parceiro precisa deixar rastro: sem isto so aparecia
 * no log da function, que ninguem le. A tabela `webhook_contract_violations` e
 * lida pelo painel de versoes (versao por parceiro + campo recusado).
 *
 * Nunca lanca: a resposta ao parceiro nao pode virar 500 porque o insert da
 * trilha falhou.
 */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import type { ContractFailure } from "./errors.ts";

export async function registrarRecusa(
  client: SupabaseClient,
  parceiro: string,
  versao: string,
  falha: ContractFailure,
  requestId: string | null,
): Promise<void> {
  const campos = falha.fields.length > 0
    ? falha.fields
    : [{ path: "", code: falha.code, message: falha.message }];
  try {
    await client.from("webhook_contract_violations").insert(
      campos.map((campo) => ({
        parceiro,
        versao,
        codigo: falha.code,
        campo: campo.path || null,
        mensagem: campo.message,
        request_id: requestId,
      })),
    );
  } catch {
    // Trilha e observabilidade: a resposta original sempre prevalece.
  }
}
