import type { ValidationError } from "./validate.ts";
import { log } from "./logger.ts";

/**
 * Etapa 050: absorve o antigo `contract-validator.ts`. A única coisa que ele
 * fazia além de rodar o validador era gravar o resultado em
 * `contract_test_logs` (lida por `useContractHealth` / `ContractHealthPanel`,
 * o painel de saúde das integrações). Quem chama já sabia o resultado — agora
 * informa no lugar de um callback que só podia lançar.
 *
 * Mesmas colunas e mesmo comportamento: hash SHA-256 do payload no lugar do
 * corpo bruto (LGPD, etapa 015); erro em `errors`; nunca derruba o chamador.
 */
export async function registrarContratoLog(
  // O cliente do supabase-js tipado nao casa com interface estrutural no
  // `insert` (generico), e o original era `any` — mantem o mesmo contrato.
  // deno-lint-ignore no-explicit-any
  supabaseClient: any,
  entidade: string,
  payload: unknown,
  erro?: ValidationError | Error | string,
): Promise<void> {
  const inicio = Date.now();
  const errors =
    erro !== undefined
      ? [
          erro instanceof Error
            ? "field" in erro
              ? `${(erro as ValidationError).field}: ${erro.message}`
              : erro.message
            : String(erro),
        ]
      : [];

  let payloadHash: string | null = null;
  try {
    const raw = JSON.stringify(payload);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(raw),
    );
    payloadHash = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    // best-effort — payload não serializável não impede o registro
  }

  try {
    const { error } = await supabaseClient
      .from("contract_test_logs")
      .insert({
        entity_name: entidade,
        payload_hash: payloadHash,
        is_valid: errors.length === 0,
        errors: errors.length > 0 ? errors : null,
        latency_ms: Date.now() - inicio,
      });
    if (error) log.error("Failed to log contract test:", error);
  } catch (falha) {
    log.error("Failed to log contract test:", {
      falha: falha instanceof Error ? falha.message : String(falha),
    });
  }
}
