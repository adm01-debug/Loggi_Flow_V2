/**
 * Alvo dos smoke tests das edge functions.
 *
 * Esses testes batem numa instância real (`${SUPABASE_URL}/functions/v1/...`).
 * Sem instância configurada eles não têm o que medir, então **são ignorados** em
 * vez de falhar — era por isso que `ci-nexus.yml` precisava do `|| true`, que de
 * quebra escondia qualquer falha de verdade.
 *
 * Antes, cada arquivo começava com `import "…/dotenv/load.ts"`, que **estoura no
 * import** quando não há `.env` (`NotCapable: Requires read access to ".env"`) ou
 * quando o `.env.example` lista variável ausente (`MissingEnvVarsError`). Ou seja:
 * os 34 arquivos falhavam sempre na CI, nunca por causa do código testado.
 *
 * Para rodar os smoke tests de verdade, exporte antes:
 *   VITE_SUPABASE_URL=https://<ref>.supabase.co
 *   VITE_SUPABASE_PUBLISHABLE_KEY=<anon key>
 */

function envVar(name: string): string | undefined {
  try {
    return Deno.env.get(name) || undefined;
  } catch {
    // Sem --allow-env: trata como não configurado em vez de quebrar o módulo.
    return undefined;
  }
}

// De propósito só as `VITE_*`, sem cair em `SUPABASE_URL`/`SUPABASE_ANON_KEY`:
// `deno test` roda todos os arquivos no mesmo processo, e
// `scheduled-reports/index.test.ts` e `ai-logistics-assistant/index.test.ts`
// fazem `Deno.env.set("SUPABASE_URL", ...)` no topo. Qualquer fallback para
// essas variáveis ligaria os smoke tests por efeito colateral de outro arquivo,
// que foi exatamente o que aconteceu na primeira versão deste módulo.
const url = envVar("VITE_SUPABASE_URL");
const anon = envVar("VITE_SUPABASE_PUBLISHABLE_KEY");

/** `true` só quando há instância e chave para apontar. */
export const SMOKE_ENABLED = Boolean(url && anon);

/** URL base. Mantém o antigo `http://localhost:54321` como valor inerte quando desabilitado. */
export const SMOKE_URL = url ?? "http://localhost:54321";

/** Chave anônima. Valor inerte quando desabilitado. */
export const SMOKE_ANON = anon ?? "anon";

/**
 * Registra um smoke test, ignorado quando não há alvo configurado.
 * Mesma assinatura de `Deno.test(nome, fn)`.
 */
export function smokeTest(name: string, fn: () => void | Promise<void>): void {
  Deno.test({ name, ignore: !SMOKE_ENABLED }, fn);
}
