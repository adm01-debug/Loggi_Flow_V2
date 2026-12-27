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
interface CampoDeContrato {
  path?: unknown;
  message?: unknown;
}

/** Texto gravado em `contract_test_logs.errors`: campo(s) + motivo. */
function descreverErro(erro: ValidationError | Error | string): string {
  if (!(erro instanceof Error)) return String(erro);
  const comCampos = erro as Error & { fields?: unknown };
  if (Array.isArray(comCampos.fields) && comCampos.fields.length > 0) {
    const partes = (comCampos.fields as CampoDeContrato[]).map((campo) => {
      const caminho = typeof campo?.path === "string" ? campo.path : "(raiz)";
      const motivo =
        typeof campo?.message === "string" ? campo.message : erro.message;
      return `${caminho}: ${motivo}`;
    });
    return partes.join("; ");
  }
  if ("field" in erro) {
    return `${(erro as ValidationError).field}: ${erro.message}`;
  }
  return erro.message;
}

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
  // `fields[]` antes de `field`: desde que os webhooks passaram a recusar com
  // `ContractFailure` (`_shared/contracts/errors.ts`), o erro carrega uma LISTA
  // de campos e nao mais o `field` unico do `ValidationError`. Sem este ramo o
  // painel de saude das integracoes gravava so "Payload invalido." em toda
  // recusa e perdia justamente o campo que falhou — medido.
  const errors = erro === undefined ? [] : [descreverErro(erro)];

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
    const { error } = await supabaseClient.from("contract_test_logs").insert({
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
