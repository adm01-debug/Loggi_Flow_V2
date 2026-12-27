/**
 * Contrato de entrada do `scheduled-reports`, ligado ao handler.
 *
 * Metade dos testes mede a RECUSA (422 no envelope unico, com o campo culpado em
 * `fields[].path`); a outra metade e a prova que importa mais: o que o handler
 * ACEITAVA antes do schema continua passando. Cada caso aceito abaixo foi lido
 * em `fields.ts`/`index.ts`, nao suposto.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";

// Antes do import do handler: `index.ts` le o ambiente por requisicao, mas
// `_shared/cors.ts` le `ALLOWED_ORIGINS` no import.
Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");

import { MAX_REPORT_ID, MAX_REPORT_NAME, v1 } from "./contract.ts";
import { ALLOWED_ACTIONS, REPORT_TYPES } from "./fields.ts";
import { handler } from "./index.ts";

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

function aceita(corpo: unknown): boolean {
  return v1.safeParse(corpo).success;
}

const CRIACAO_MINIMA = {
  action: "create",
  reportData: { name: "Relatorio", report_type: "entregas" },
};

Deno.test("o menor corpo valido de cada acao passa", () => {
  for (const corpo of [
    CRIACAO_MINIMA,
    { action: "update", reportId: "rel-1", reportData: { is_active: false } },
    { action: "delete", reportId: "rel-1" },
    { action: "list" },
    { action: "generate", reportData: { report_type: "sla" } },
    { action: "run_due" },
  ]) {
    assertEquals(caminhos(corpo), [], `recusou ${JSON.stringify(corpo)}`);
  }
});

Deno.test("os ramos do schema sao exatamente a allowlist de fields.ts", () => {
  // A allowlist aparece em dois lugares porque a uniao discriminada precisa de
  // um `z.literal` por ramo. Este teste e o que impede as duas de divergirem:
  // acao nova so em `fields.ts` nao teria ramo, e so no schema nao teria `case`.
  const ramos = v1.options.map((o) => o.shape.action.value);
  assertEquals([...ramos].sort(), [...ALLOWED_ACTIONS].sort());
});

Deno.test("acao fora da allowlist e recusada apontando `action`", () => {
  for (const action of ["unknown", "", " delete ", 12345, null, undefined]) {
    const corpo: Record<string, unknown> = { reportId: "rel-1" };
    if (action !== undefined) corpo.action = action;
    assertEquals(
      caminhos(corpo),
      ["action"],
      `deveria recusar so em action: ${JSON.stringify(action)}`,
    );
  }
});

Deno.test("reportId segue com o teto de 64 medido no texto aparado", () => {
  // Aceito antes e agora: 64 uteis com espaco em volta (requireString apara
  // ANTES de comparar com maxLength).
  assert(
    aceita({
      action: "delete",
      reportId: `  ${"x".repeat(MAX_REPORT_ID)}  `,
    }),
  );
  for (const reportId of [
    "",
    "   ",
    "x".repeat(MAX_REPORT_ID + 1),
    12345,
    null,
  ]) {
    assertEquals(
      caminhos({ action: "delete", reportId }),
      ["reportId"],
      `deveria recusar so em reportId: ${JSON.stringify(reportId)}`,
    );
  }
  assertEquals(caminhos({ action: "delete" }), ["reportId"]);
});

Deno.test("create exige name e report_type, com um erro por campo", () => {
  for (const [reportData, path] of [
    [{ report_type: "entregas" }, "reportData.name"],
    [{ name: "   ", report_type: "entregas" }, "reportData.name"],
    [
      { name: "x".repeat(MAX_REPORT_NAME + 1), report_type: "entregas" },
      "reportData.name",
    ],
    [{ name: "Relatorio" }, "reportData.report_type"],
    [
      { name: "Relatorio", report_type: "inexistente" },
      "reportData.report_type",
    ],
    [{ name: "Relatorio", report_type: "" }, "reportData.report_type"],
  ] as [unknown, string][]) {
    assertEquals(
      caminhos({ action: "create", reportData }),
      [path],
      `esperava so ${path} em ${JSON.stringify(reportData)}`,
    );
  }
  // reportData ausente/nao-objeto: o handler ja recusava (asRecord virava {} e
  // `name` faltava); o schema aponta o campo que faltou de verdade.
  for (const reportData of [undefined, null, "texto", [1, 2]]) {
    const corpo: Record<string, unknown> = { action: "create" };
    if (reportData !== undefined) corpo.reportData = reportData;
    assertEquals(caminhos(corpo), ["reportData"]);
  }
});

Deno.test("o que o handler ja coagia continua aceito no create", () => {
  const base = { name: "Relatorio", report_type: "entregas" };
  for (const reportData of [
    // requireNumber aceita texto numerico (o <select> da tela manda string).
    { ...base, day_of_week: "3" },
    { ...base, day_of_month: " 15 " },
    // Nao-inteiro passava: requireNumber so confere min/max.
    { ...base, day_of_week: 3.5 },
    // Enum com espaco em volta chegava aparado.
    { ...base, report_type: "  entregas  ", frequency: " daily " },
    // Nulos que `fields.ts` le como "campo nao enviado".
    {
      ...base,
      frequency: null,
      day_of_week: null,
      day_of_month: null,
      time_of_day: null,
      recipients: null,
      filters: null,
    },
    // "" em time_of_day e pulado (fields.ts:118-119).
    { ...base, time_of_day: "" },
    { ...base, time_of_day: " 08:00 " },
    { ...base, time_of_day: "23:59:59" },
    // Interior do array nao e tipado: os nao-strings sao filtrados.
    { ...base, recipients: [1, "a@b.c", null] },
    { ...base, recipients: [] },
    { ...base, filters: {} },
    // Campo fora da allowlist e descartado por buildReportFields, nao recusado.
    { ...base, campo_que_nao_existe: "valor", user_id: "outro" },
  ]) {
    assertEquals(
      caminhos({ action: "create", reportData }),
      [],
      `recusou corpo que o handler aceitava: ${JSON.stringify(reportData)}`,
    );
  }
  // Chave extra no topo: o handler nunca a leu.
  assert(aceita({ ...CRIACAO_MINIMA, sobrando: true }));
});

Deno.test(
  "tipos que o handler ja recusava seguem recusados, no mesmo campo",
  () => {
    const base = { name: "Relatorio", report_type: "entregas" };
    for (const [reportData, path] of [
      [{ ...base, day_of_week: 7 }, "reportData.day_of_week"],
      [{ ...base, day_of_week: -1 }, "reportData.day_of_week"],
      [{ ...base, day_of_week: "abc" }, "reportData.day_of_week"],
      [{ ...base, day_of_week: true }, "reportData.day_of_week"],
      [{ ...base, day_of_week: [3] }, "reportData.day_of_week"],
      [{ ...base, day_of_month: 0 }, "reportData.day_of_month"],
      [{ ...base, day_of_month: 32 }, "reportData.day_of_month"],
      [{ ...base, frequency: "anual" }, "reportData.frequency"],
      [{ ...base, frequency: "" }, "reportData.frequency"],
      [{ ...base, time_of_day: "25:00" }, "reportData.time_of_day"],
      [{ ...base, time_of_day: "   " }, "reportData.time_of_day"],
      [{ ...base, recipients: { nao: "array" } }, "reportData.recipients"],
      [{ ...base, filters: [] }, "reportData.filters"],
      // `is_active: null` ja era 422 (fields.ts exige boolean quando a chave existe).
      [{ ...base, is_active: null }, "reportData.is_active"],
      [{ ...base, is_active: "true" }, "reportData.is_active"],
    ] as [unknown, string][]) {
      assertEquals(
        caminhos({ action: "create", reportData }),
        [path],
        `esperava so ${path} em ${JSON.stringify(reportData)}`,
      );
    }
  },
);

Deno.test("update nao inventa teto nem exige campo que era opcional", () => {
  const comDados = (reportData: unknown) => ({
    action: "update",
    reportId: "rel-1",
    reportData,
  });
  // `optionalString` no update so confere o tipo: nome longo passava.
  assert(aceita(comDados({ name: "x".repeat(MAX_REPORT_NAME + 50) })));
  // ""/null sao lidos como "nao enviado" nos dois campos de texto.
  assert(aceita(comDados({ name: "", report_type: "" })));
  assert(aceita(comDados({ name: null, report_type: null })));
  // reportData vazio passa no schema: quem recusa e o handler
  // ("reportData has no updatable field"), que depende das chaves sobreviventes.
  assert(aceita(comDados({})));
  // Tipo trocado segue recusado no proprio campo.
  assertEquals(caminhos(comDados({ name: 12345 })), ["reportData.name"]);
  assertEquals(caminhos(comDados({ report_type: "   " })), [
    "reportData.report_type",
  ]);
});

Deno.test("generate nao valida o que o handler ignora", () => {
  // `recipients` de tipo errado e ignorado e `filters` chega como `_filters`,
  // sem uso: recusar passaria a quebrar corpo que hoje responde 200.
  assert(
    aceita({
      action: "generate",
      reportData: {
        report_type: "expedicao_diaria",
        recipients: "nao-array",
        filters: { cliente: "X" },
      },
    }),
  );
  assertEquals(
    caminhos({ action: "generate", reportData: { report_type: "nenhum" } }),
    ["reportData.report_type"],
  );
});

/** Resposta do handler, com o corpo ja lido. */
async function chamar(corpo: unknown) {
  const res = await handler(
    new Request("https://localhost/scheduled-reports", {
      method: "POST",
      headers: {
        Authorization: "Bearer service-de-teste",
        "content-type": "application/json",
      },
      body: JSON.stringify(corpo),
    }),
  );
  return { status: res.status, corpo: await res.json() };
}

Deno.test({
  name: "handler: corpo invalido sai 422 no envelope unico, com o path",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const { status, corpo } = await chamar({ action: "delete" });
    assertEquals(status, 422);
    assertEquals(corpo.code, "VALIDATION_FAILED");
    assertEquals(
      corpo.fields.map((f: { path: string }) => f.path),
      ["reportId"],
    );

    const acao = await chamar({ action: "unknown" });
    assertEquals(acao.status, 422);
    assertEquals(acao.corpo.code, "VALIDATION_FAILED");
    assertEquals(
      acao.corpo.fields.map((f: { path: string }) => f.path),
      ["action"],
    );
  },
});

Deno.test({
  name: "handler: sem identidade e 401, nao 422 (a validacao vem depois da auth)",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const res = await handler(
      new Request("https://localhost/scheduled-reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        // Corpo que o schema recusaria: mesmo assim a resposta e 401.
        body: JSON.stringify({ action: "delete" }),
      }),
    );
    assertEquals(res.status, 401);
  },
});

Deno.test({
  name: "handler: a recusa diz QUAL campo corrigir, nao so `Payload invalido.`",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    // `validarCom` fixa "Payload invalido." no envelope e o toast da tela mostra
    // `message` (`useScheduledReports.tsx:130,159`): sem o reaproveitamento de
    // `fields[0].message` em `index.ts`, quem cadastra nao sabia o que corrigir.
    for (const [corpo, mensagem] of [
      [
        {
          action: "create",
          reportData: { name: "", report_type: "entregas" },
        },
        "name is required and must be a non-empty string",
      ],
      [
        {
          action: "create",
          reportData: {
            name: "x".repeat(MAX_REPORT_NAME + 1),
            report_type: "entregas",
          },
        },
        `name must be at most ${MAX_REPORT_NAME} characters`,
      ],
      [
        { action: "create", reportData: { name: "R", report_type: "zzz" } },
        `report_type must be one of: ${REPORT_TYPES.join(", ")}`,
      ],
      [
        {
          action: "create",
          reportData: { name: "R", report_type: "entregas", day_of_week: 9 },
        },
        "day_of_week must be <= 6",
      ],
      [
        {
          action: "create",
          reportData: {
            name: "R",
            report_type: "entregas",
            time_of_day: "25:00",
          },
        },
        "time_of_day has invalid format",
      ],
      [
        { action: "update", reportId: "" },
        `reportId is required and must be a non-empty string`,
      ],
      [
        { action: "unknown" },
        `action must be one of: ${ALLOWED_ACTIONS.join(", ")}`,
      ],
    ] as [unknown, string][]) {
      const { status, corpo: resposta } = await chamar(corpo);
      assertEquals(status, 422);
      assertEquals(resposta.message, mensagem, JSON.stringify(corpo));
      // O detalhe segue tambem em `fields[]`, no campo culpado.
      assertEquals(resposta.fields[0].message, mensagem);
    }
  },
});
