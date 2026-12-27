/**
 * Contrato v1 do `resend-email`: o que o schema recusa e, na outra metade, o
 * que ele continua aceitando.
 *
 * Duas camadas. A primeira mede o schema sozinho (`v1.safeParse`) contra as
 * regras que `parseEmailRequest` ja aplicava — a regra de ouro aqui e que
 * NENHUM corpo aceito antes passe a ser recusado, entao metade dos casos e de
 * aceitacao (espaco em volta do endereco, `from` nulo/vazio, campo extra,
 * assunto de exatamente 200). A segunda mede o schema LIGADO ao handler, com os
 * casos do proprio gerador do harness (`negativeCases.ts`) — ate 2026-12-26
 * nenhum teste do repo exercitava a ligacao desta funcao.
 *
 * A classificacao em `_shared/harnessContrato/contratoDeEntrada.ts` ainda diz
 * `SEM_SCHEMA_LIGADO` e e do orquestrador da leva mover a funcao para
 * `CONTRATOS_DE_ENTRADA`; enquanto isso nao acontece, os casos gerados rodam
 * daqui, com os mesmos campos que a entrada do registro vai declarar.
 *
 * A auth e o rate limit rodam ANTES da validacao (`index.ts:26-63`), entao o
 * caso negativo so chega ao schema com `x-internal-secret` valido; sem ele o
 * handler responde 401 e nunca confirma o formato esperado. `RESEND_API_KEY`
 * tambem e lida antes (`index.ts:65`), dai o env no teste. O `fetch` e trocado
 * para que nem o limitador (`rate_limit_logs`) nem a api.resend.com sejam
 * tocados.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import {
  MAX_HTML_LENGTH,
  MAX_RECIPIENTS,
  MAX_SUBJECT_LENGTH,
} from "./limites.ts";
import {
  type CampoDoPayload,
  gerarCasosNegativos,
} from "../_shared/harnessContrato/negativeCases.ts";

Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
Deno.env.set("INTERNAL_FN_SECRET", "segredo-de-contrato");
Deno.env.set("RESEND_API_KEY", "re_chave_de_teste");

const { handler } = await import("./index.ts");

/** Menor corpo que o handler aceita hoje. */
const MINIMO = { to: "destino@example.com", subject: "t", html: "<p>t</p>" };

/**
 * Campos do registro de contratos de entrada, exercitados aqui pelo MESMO
 * gerador que `_shared/harnessContrato/contratoDeEntrada.test.ts:48` usa. Rodam
 * neste arquivo porque a entrada em `CONTRATOS_DE_ENTRADA` e do orquestrador da
 * leva: sem estes casos aqui, os 12 que o gerador produz para esta funcao nao
 * seriam cobertos por teste nenhum ate la.
 *
 * `from` fica DE FORA de proposito: o gerador produz "como null" e "como texto
 * vazio" como recusas, e nesta funcao os dois sao ACEITOS (`parse.ts:72` trata
 * ausente, `null` e `""` como "use o remetente padrao"). Declarar `from` aqui
 * exigiria 422 de um corpo que o handler sempre aceitou.
 */
const CAMPOS: CampoDoPayload[] = [
  { nome: "to", tipo: "string" },
  { nome: "subject", tipo: "string" },
  { nome: "html", tipo: "string" },
];

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

const fetchOriginal = globalThis.fetch;

async function chamar(
  corpo: unknown,
): Promise<{ status: number; json: Record<string, unknown> }> {
  globalThis.fetch = ((entrada: string | URL | Request) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada);
    if (url.includes("api.resend.com")) {
      return Promise.resolve(Response.json({ id: "env-de-teste" }));
    }
    // Tabela `rate_limit_logs` vazia = dentro do limite.
    return Promise.resolve(Response.json([]));
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request("https://teste.local/", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-internal-secret": "segredo-de-contrato",
        },
        body: JSON.stringify(corpo),
      }),
    );
    const texto = await res.text();
    return { status: res.status, json: texto ? JSON.parse(texto) : {} };
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

// --- schema sozinho: o que CONTINUA aceito ---

Deno.test("to aceita string solta e lista, com espaco em volta", () => {
  // `requireRecipient` media `value.trim()` (`parse.ts:30`): endereco com espaco
  // sobrando era ACEITO e um `z.string().email()` seco o recusaria.
  for (const to of [
    "a@b.com",
    " a@b.com ",
    ["a@b.com"],
    ["a@b.com", " c@d.com.br "],
    Array.from({ length: MAX_RECIPIENTS }, (_, i) => `u${i}@b.com`),
  ]) {
    assertEquals(v1.safeParse({ ...MINIMO, to }).success, true, String(to));
  }
});

Deno.test("from ausente, nulo ou vazio continua valendo o padrao", () => {
  // `parse.ts:72` trata os tres como ausente e o handler poe o remetente padrao.
  // `.optional()` sozinho recusaria `null` e quebraria quem serializa assim.
  for (const from of [undefined, null, ""]) {
    assertEquals(
      v1.safeParse({ ...MINIMO, from }).success,
      true,
      JSON.stringify(from),
    );
  }
  assertEquals(
    v1.safeParse({ ...MINIMO, from: "Loggi <no-reply@promobrindes.com.br>" })
      .success,
    true,
  );
});

Deno.test("teto mede o texto aparado, nao o cru", () => {
  // `requireString` compara `val.trim().length` com o teto (`validate.ts:34`):
  // 200 com espaco sobrando era ACEITO.
  const noLimite = "x".repeat(MAX_SUBJECT_LENGTH);
  assertEquals(v1.safeParse({ ...MINIMO, subject: noLimite }).success, true);
  assertEquals(
    v1.safeParse({ ...MINIMO, subject: ` ${noLimite} ` }).success,
    true,
  );
  assertEquals(
    v1.safeParse({ ...MINIMO, html: "x".repeat(MAX_HTML_LENGTH) }).success,
    true,
  );
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // `parseEmailRequest` (`parse.ts:46-80`) le so to/subject/html/from e ignora o
  // resto: chave extra nunca derrubou a requisicao.
  assertEquals(v1.safeParse({ ...MINIMO, __fuzz__: true }).success, true);
});

// --- schema sozinho: o que e recusado, com um erro por campo ---

Deno.test("to invalido e recusado so em to, mesmo dentro da lista", () => {
  for (const to of [
    undefined,
    null,
    12345,
    {},
    "",
    "   ",
    "invalido",
    "a@b",
    "x@y.com\r\nBcc: outro@z.com",
    "a".repeat(320) + "@b.com",
    [],
    ["a@b.com", 7],
    ["a@b.com", "invalido"],
    // Dois enderecos ruins: ainda UM objeto em `fields`, senao o formulario
    // recebe duas mensagens para o mesmo campo.
    ["ruim", "pior"],
    Array.from({ length: MAX_RECIPIENTS + 1 }, (_, i) => `u${i}@b.com`),
  ]) {
    assertEquals(
      caminhos({ ...MINIMO, to }),
      ["to"],
      `deveria recusar so em to: ${JSON.stringify(to)}`,
    );
  }
});

Deno.test("subject e html invalidos sao recusados no proprio campo", () => {
  for (const valor of [undefined, null, 12345, "", "   "]) {
    assertEquals(caminhos({ ...MINIMO, subject: valor }), ["subject"]);
    assertEquals(caminhos({ ...MINIMO, html: valor }), ["html"]);
  }
  assertEquals(
    caminhos({ ...MINIMO, subject: "x".repeat(MAX_SUBJECT_LENGTH + 1) }),
    ["subject"],
  );
  assertEquals(caminhos({ ...MINIMO, html: "x".repeat(MAX_HTML_LENGTH + 1) }), [
    "html",
  ]);
});

Deno.test("from fora do formato e recusado em from", () => {
  // Mesma lista que `tests/contracts/resend-email-contrato.spec.ts` ja exigia
  // de `parseEmailRequest`.
  for (const from of [
    "invalido",
    "a@b",
    "x@y.com\r\nBcc: outro@z.com",
    "Nome <a@b>",
    "   ",
    42,
    ["a@b.com"],
  ]) {
    assertEquals(
      caminhos({ ...MINIMO, from }),
      ["from"],
      `deveria recusar so em from: ${JSON.stringify(from)}`,
    );
  }
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", [1]]) {
    assertEquals(v1.safeParse(corpo).success, false, JSON.stringify(corpo));
  }
});

// --- schema ligado ao handler ---

Deno.test("menor corpo valido nao e recusado pelo schema", async () => {
  const { status, json } = await chamar(MINIMO);
  assert(
    status !== 422,
    `o schema recusou o proprio payload minimo: ${JSON.stringify(json)}`,
  );
  assertEquals(status, 200);
  assertEquals(json.success, true);
});

// Os 12 casos do gerador (3 campos x ausente/tipo trocado/null/texto vazio),
// cada um contra o handler. O 13o caso que ele produz, "campo desconhecido",
// fica fora: o schema e `.passthrough()` de proposito e a entrada do registro
// declara `recusaCampoExtra: false`, exatamente como
// `contratoDeEntrada.test.ts:51-53` o pula.
for (const caso of gerarCasosNegativos(MINIMO, CAMPOS)) {
  if (caso.titulo === "campo desconhecido") continue;
  Deno.test(`${caso.titulo} vira 422 com o campo no envelope`, async () => {
    const { status, json } = await chamar(caso.aplicar(MINIMO));
    assertEquals(status, 422, caso.titulo);
    assertEquals(json.code, "VALIDATION_FAILED", caso.titulo);
    const fields = json.fields as { path: string }[];
    assertEquals(
      fields.map((f) => f.path),
      [caso.path],
      caso.titulo,
    );
  });
}

Deno.test(
  "payload invalido sai 422 no envelope unico com o campo certo",
  async () => {
    // So o que o gerador NAO alcanca: `to` e tipado como string no registro
    // (aceita string solta ou lista), entao lista vazia nao sai de la; e `from`
    // fica fora de `CAMPOS` porque nulo e vazio sao aceitos.
    const casos: [unknown, string][] = [
      [{ ...MINIMO, to: [] }, "to"],
      [{ ...MINIMO, from: "Nome <a@b>" }, "from"],
    ];
    for (const [corpo, path] of casos) {
      const { status, json } = await chamar(corpo);
      assertEquals(status, 422, JSON.stringify(corpo));
      assertEquals(json.code, "VALIDATION_FAILED", JSON.stringify(corpo));
      const fields = json.fields as { path: string }[];
      assertEquals(
        fields.map((f) => f.path),
        [path],
        JSON.stringify(corpo),
      );
    }
  },
);

Deno.test("sem segredo interno o 401 vem antes do 422", async () => {
  // Corpo vazio + sem auth: o handler nao pode confirmar o formato esperado.
  globalThis.fetch = (() => Promise.resolve(Response.json([]))) as typeof fetch;
  try {
    const res = await handler(
      new Request("https://teste.local/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      }),
    );
    await res.text();
    assertEquals(res.status, 401);
  } finally {
    globalThis.fetch = fetchOriginal;
  }
});
