/**
 * Contrato v1 do `rodonaves-api`, ligado ao handler.
 *
 * Metade dos casos mede a RECUSA (422 no envelope unico, com `action` em
 * `fields[].path`); a outra metade e a prova que importa mais: o conjunto do
 * que o handler recusava NAO mudou — so o formato da recusa. Cada caso foi
 * medido lendo `index.ts` e `parse.ts`, nao suposto.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  restaurarFetch,
  stubarFetch,
} from "../_shared/harnessContrato/stubFetch.ts";

// Antes do import do handler: `_shared/cors.ts` le `ALLOWED_ORIGINS` no import.
Deno.env.set("ALLOWED_ORIGINS", "https://loggi.gift.app.br");
Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
Deno.env.set("SUPABASE_ANON_KEY", "anon-de-teste");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
Deno.env.set("INTERNAL_FN_SECRET", "segredo-de-teste");

import { v1 } from "./contract.ts";
import { handler } from "./index.ts";

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

Deno.test("menor corpo valido: so `action`, com um caractere", () => {
  // A guarda antiga recusava apenas `!action || typeof action !== "string"`:
  // qualquer texto de 1 caractere ou mais passava dela.
  assertEquals(v1.safeParse({ action: "a" }).success, true);
  assertEquals(v1.safeParse({ action: "track" }).success, true);
});

Deno.test(
  "os 4 negativos da guarda antiga: ausente, tipo, null e vazio",
  () => {
    for (const corpo of [
      {},
      { action: 123 },
      { action: null },
      { action: "" },
    ]) {
      const r = v1.safeParse(corpo);
      assertEquals(r.success, false, JSON.stringify(corpo));
      // Um erro por campo: nada de `.refine` encadeado gerando dois `fields[]`
      // com o mesmo path, que confundiria o front.
      assertEquals(caminhos(corpo), ["action"], JSON.stringify(corpo));
      if (!r.success) {
        assertEquals(r.error.issues[0].message, "action is required");
      }
    }
  },
);

Deno.test("parametros da acao seguem fora do schema do corpo", () => {
  // `.passthrough()`: quem fecha formato/tipo/tamanho dos parametros e
  // `parseAcao` (`parse.ts`), por acao. Tipar aqui recusaria corpo aceito hoje.
  for (const corpo of [
    { action: "track", invoiceKey: 42 },
    { action: "health-all", qualquerCoisa: { aninhado: [1, 2] } },
    { action: "quotation", cnpjRemetente: null, extra: "livre" },
  ]) {
    assertEquals(v1.safeParse(corpo).success, true, JSON.stringify(corpo));
  }
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(v1.safeParse(corpo).success, false, String(corpo));
  }
});

Deno.test("`action` com espaco em volta continua ACEITA pelo schema", () => {
  // Sem `.trim()`: o handler nao aparava antes do `switch`, entao `" track"`
  // caia no `default` (400 `Unknown action`). Aparar aqui passaria a despachar
  // esse corpo como `track`, mudando comportamento.
  assertEquals(v1.safeParse({ action: " track" }).success, true);
});

function requisicao(corpo: unknown, comSegredo = true): Request {
  return new Request("https://localhost/rodonaves-api", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(comSegredo ? { "x-internal-secret": "segredo-de-teste" } : {}),
    },
    body: JSON.stringify(corpo),
  });
}

Deno.test({
  name: "handler: corpo invalido sai 422 no envelope unico, apontando `action`",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    stubarFetch();
    try {
      for (const corpo of [
        {},
        { action: 123 },
        { action: null },
        { action: "" },
      ]) {
        const res = await handler(requisicao(corpo));
        assertEquals(res.status, 422, JSON.stringify(corpo));
        const body = await res.json();
        assertEquals(body.code, "VALIDATION_FAILED");
        assertEquals(
          body.fields.map((f: { path: string }) => f.path),
          ["action"],
        );
        assertEquals(res.headers.get("X-Contract-Version"), "v1");
      }
    } finally {
      restaurarFetch();
    }
  },
});

Deno.test({
  name: 'handler: `" track"` segue em 400 `Unknown action`, nao em 422',
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    stubarFetch();
    try {
      const res = await handler(requisicao({ action: " track" }));
      assertEquals(res.status, 400);
      const body = await res.json();
      assert(
        String(body.error).startsWith("Unknown action:"),
        `esperado "Unknown action:", veio ${JSON.stringify(body)}`,
      );
    } finally {
      restaurarFetch();
    }
  },
});

Deno.test({
  name: "handler: sem identidade e 401, nao 422 (validacao depois da auth)",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    stubarFetch();
    try {
      // Corpo que o schema recusaria: mesmo assim a resposta e 401, para nao
      // confirmar o formato esperado a quem nao prova identidade.
      const res = await handler(requisicao({}, false));
      assertEquals(res.status, 401);
      assertEquals((await res.json()).error, "unauthorized");
    } finally {
      restaurarFetch();
    }
  },
});
