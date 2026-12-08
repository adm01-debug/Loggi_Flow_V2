// Gate de autenticação das edge functions (pendência 07-06).
//
// Nenhuma destas funções está em `supabase/config.toml`, então vale o default da
// plataforma: `verify_jwt = true`, que **aceita a anon key** — e a anon key é
// pública (vai no bundle do front). Por isso cada uma precisa de checagem de
// identidade no próprio código. Este teste lê o fonte e reprova se a checagem
// sumir, do mesmo jeito que `webhookSignature.test.ts` faz com o HMAC.
import { assert, assertEquals } from "jsr:@std/assert@1";

/** Quem é chamada por usuário autenticado (front) e/ou por outra edge (service_role). */
const EXIGEM_REQUIRE_USER = [
  // Etapa 026 do plano de transportadoras (2026-12-09): porta única das
  // transportadoras, chamada pelo front como as demais.
  "carrier-gateway",
  "smart-carrier-selection",
  "check-rate-limit",
  "bitrix24-integration",
  "whatsapp-notification",
];

/** Quem só o cron chama: x-internal-secret ou Bearer service_role. */
const EXIGEM_SEGREDO_INTERNO = [
  "db-health-snapshot",
  "db-health-weekly-report",
  "db-regression-monitor",
  "accuracy-weekly-digest",
];

/**
 * Ação privilegiada: papel, não só usuário válido.
 * `external-db-bridge` entrou aqui em 2026-12-02 (ficha 05-10): roda consulta
 * privilegiada num banco de terceiro com a service key dele — usuário comum não
 * precisa disso.
 */
const EXIGEM_PAPEL = ["execute-protocol", "external-db-bridge"];

async function fonte(nome: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${nome}/index.ts`, import.meta.url),
  );
}

Deno.test("funções chamadas pelo front exigem requireUser", async () => {
  for (const nome of EXIGEM_REQUIRE_USER) {
    const src = await fonte(nome);
    assert(
      src.includes('from "../_shared/auth.ts"'),
      `${nome}: não importa os helpers de auth`,
    );
    assert(
      src.includes("requireUser(req)"),
      `${nome}: não chama requireUser(req)`,
    );
    // Identidade opcional não vale: era o furo de external-db-bridge e
    // smart-carrier-selection (`if (authHeader)` e segue sem usuário).
    assert(
      src.includes("if (!auth.ok)") || src.includes("!auth.ok ||"),
      `${nome}: não recusa quando requireUser falha`,
    );
  }
});

Deno.test(
  "funções de cron exigem x-internal-secret ou service_role",
  async () => {
    for (const nome of EXIGEM_SEGREDO_INTERNO) {
      const src = await fonte(nome);
      assert(
        src.includes("requireInternalSecret(req)"),
        `${nome}: não chama requireInternalSecret(req)`,
      );
      assert(
        src.includes('"service_role"') || src.includes("'service_role'"),
        `${nome}: não aceita/confere service_role como alternativa ao segredo`,
      );
    }
  },
);

Deno.test(
  "execute-protocol exige papel admin, não só usuário válido",
  async () => {
    for (const nome of EXIGEM_PAPEL) {
      const src = await fonte(nome);
      assert(
        src.includes("requireRole(req,"),
        `${nome}: não chama requireRole`,
      );
      assert(src.includes('"admin"'), `${nome}: não exige o papel admin`);
    }
  },
);

Deno.test(
  "nenhuma das 10 voltou a tratar o Authorization como opcional",
  async () => {
    const todas = [
      ...EXIGEM_REQUIRE_USER,
      ...EXIGEM_SEGREDO_INTERNO,
      ...EXIGEM_PAPEL,
    ];
    // Antes era um numero solto (10). Toda funcao nova na lista virava falha
    // herdada em todas as PRs; o que importa aqui e nao haver repetido nem
    // lista esquecida, e o laco abaixo continua cobrindo cada fonte.
    assertEquals(new Set(todas).size, todas.length, "funcao repetida entre as listas");
    for (const nome of todas) {
      const src = await fonte(nome);
      const linhas = src.split("\n");
      // `if (authHeader) {` sozinho era o padrão do furo: segue o fluxo sem usuário.
      const opcional = linhas.find((l) =>
        /^\s*if \(authHeader\) \{\s*$/.test(l),
      );
      assertEquals(
        opcional,
        undefined,
        `${nome}: voltou a tratar o Authorization como opcional`,
      );
    }
  },
);
