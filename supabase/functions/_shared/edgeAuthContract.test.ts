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
  "whatsapp-notification",
  // Achado #4 da auditoria exaustiva de 2026-12-05 (ficha 07-06, segunda onda):
  // só front (autenticado) e/ou edge→edge (service_role via invokeFunction).
  "geocode-address",
  "get-client-ip",
  "get-weather-data",
  "lalamove-api",
  "lalamove-tracking",
  "normalize-freight-response",
  "ocr-receipt-processor",
  "predict-delays",
  // Ficha 03-19 (2026-12-10): o Nexus Blast registrava "Email Automático
  // Enviado" sem mandar nada; esta function manda de verdade.
  "send-cotacao-email",
];

/** Quem só o cron chama: x-internal-secret ou Bearer service_role. */
const EXIGEM_SEGREDO_INTERNO = [
  "db-health-snapshot",
  "db-health-weekly-report",
  "db-regression-monitor",
  "accuracy-weekly-digest",
];

/**
 * Segunda onda (2026-12-05): front autenticado **e** cron no mesmo endpoint.
 * O cron manda `x-internal-secret` (não service_role — o `apikey` dele é a
 * anon key); o front manda a sessão do usuário. Por isso a checagem é
 * condicional: só exige `requireUser` quando o segredo interno não veio.
 */
const EXIGEM_SEGREDO_OU_USUARIO = [
  "accuracy-meta-monitor",
  "nexus-auto-healing",
  "rodonaves-api",
];

/**
 * Ação privilegiada: papel, não só usuário válido.
 * `external-db-bridge` entrou aqui em 2026-12-02 (ficha 05-10): roda consulta
 * privilegiada num banco de terceiro com a service key dele — usuário comum não
 * precisa disso.
 */
const EXIGEM_PAPEL = [
  "execute-protocol",
  "external-db-bridge",
  // `eventos-admin` (2026-12-17): reenvia evento da outbox para destino externo
  // chamando RPCs que só `service_role` executa. Reenvio é ação de operação.
  "eventos-admin",
  // `frete-final-apurar` (2026-12-17): grava o custo real da entrega chamando
  // `loggi_apurar_frete_final`, que só `service_role` executa, e o UPDATE publica
  // `frete_final.apurado` para o Champions. Não é ação de usuário comum.
  "frete-final-apurar",
  // `gerenciar-usuarios`: convida, desativa e reativa contas com service_role.
  "gerenciar-usuarios",
];

async function fonte(nome: string): Promise<string> {
  return await Deno.readTextFile(
    new URL(`../${nome}/index.ts`, import.meta.url),
  );
}

Deno.test("funções chamadas pelo front exigem requireUser", async () => {
  for (const nome of EXIGEM_REQUIRE_USER) {
    const src = await fonte(nome);
    assert(
      src.includes('from "../_shared/auth.ts"') ||
        src.includes("from '../_shared/auth.ts'"),
      `${nome}: não importa os helpers de auth`,
    );
    assert(
      /requireUser\(req[,)]/.test(src),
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
  "funções de front+cron exigem segredo interno ou requireUser",
  async () => {
    for (const nome of EXIGEM_SEGREDO_OU_USUARIO) {
      const src = await fonte(nome);
      assert(
        src.includes("requireInternalSecret(req)"),
        `${nome}: não chama requireInternalSecret(req)`,
      );
      assert(
        src.includes("requireUser(req)"),
        `${nome}: não chama requireUser(req)`,
      );
      assert(
        src.includes("if (!auth.ok)"),
        `${nome}: não recusa quando requireUser falha`,
      );
    }
  },
);

Deno.test(
  "nenhuma das edges listadas voltou a tratar o Authorization como opcional",
  async () => {
    const todas = [
      ...EXIGEM_REQUIRE_USER,
      ...EXIGEM_SEGREDO_INTERNO,
      ...EXIGEM_PAPEL,
      ...EXIGEM_SEGREDO_OU_USUARIO,
    ];
    // Duplicata entre as listas faria uma edge ser conferida duas vezes e outra
    // nenhuma. Checar unicidade em vez de um total fixo: quem acrescenta edge
    // function nao precisa mais vir corrigir contador.
    assertEquals(
      new Set(todas).size,
      todas.length,
      "funcao repetida entre as listas",
    );
    // Sem isto, esvaziar uma lista deixaria o teste verde sem conferir nada.
    for (const [rotulo, lista] of [
      ["EXIGEM_REQUIRE_USER", EXIGEM_REQUIRE_USER],
      ["EXIGEM_SEGREDO_INTERNO", EXIGEM_SEGREDO_INTERNO],
      ["EXIGEM_PAPEL", EXIGEM_PAPEL],
      ["EXIGEM_SEGREDO_OU_USUARIO", EXIGEM_SEGREDO_OU_USUARIO],
    ] as const) {
      assert(lista.length > 0, `${rotulo} ficou vazia`);
    }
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

// 2FA no servidor: so quem roda entre a senha e o codigo pode aceitar sessao aal1.
Deno.test(
  "aceitarAal1 fica restrito às funções chamadas antes do segundo fator",
  async () => {
    const liberadas: string[] = [];
    const raiz = new URL("../", import.meta.url);
    for await (const dir of Deno.readDir(raiz)) {
      if (!dir.isDirectory || dir.name === "_shared") continue;
      const src = await fonte(dir.name).catch(() => "");
      if (src.includes("aceitarAal1")) liberadas.push(dir.name);
    }
    assertEquals(liberadas.sort(), [
      "get-client-ip",
      "log-security-event",
      "new-device-alert",
    ]);
  },
);
