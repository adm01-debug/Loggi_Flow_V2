/**
 * Contrato v1 do `notify-client-status`, agora LIGADO ao handler.
 *
 * Antes desta leva a recusa era um `if (!entregaId)` solto no `index.ts`, que
 * respondia `400 {success:false,error:"entrega_id required"}` — sem `version`,
 * sem `requestId` e sem apontar campo. O schema recusa o MESMO conjunto e
 * responde no envelope unico (`422 VALIDATION_FAILED` com `fields[].path`).
 *
 * Por que este arquivo existe: `index.test.ts` manda sempre o payload valido
 * `{entrega_id:"entrega-1"}` nos seus 7 casos e nenhum deles toca o schema; a
 * funcao esta em `SEM_SCHEMA_LIGADO` no harness
 * (`_shared/harnessContrato/contratoDeEntrada.ts`), entao
 * `contratoDeEntrada.test.ts` tambem nao gera caso negativo para ela. Sem os
 * casos abaixo, qualquer regressao no schema passaria pela CI verde.
 *
 * Os casos cobrem as duas pontas pedidas: o menor corpo valido NAO e recusado
 * pelo schema, e um corpo invalido sai 422 com `fields[].path` apontando o
 * campo certo. O resto mede o que NAO apertou (regra de ouro: so o formato da
 * recusa muda, nunca o conjunto do que e recusado).
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

const { handler } = await import("./index.ts");

const VALIDO = { entrega_id: "entrega-1" };

/** `path` de cada problema, na ordem em que o Zod os devolveu. */
function paths(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join("."));
}

Deno.test("menor corpo valido passa e sai aparado", () => {
  const r = v1.safeParse(VALIDO);
  assertEquals(r.success, true);
  // `.trim()` do Zod transforma ANTES de medir: o handler recebe o id aparado,
  // igual ao que `body?.entrega_id` entregava quando vinha com espaco.
  const comEspaco = v1.safeParse({ entrega_id: "  entrega-1  " });
  assertEquals(comEspaco.success && comEspaco.data.entrega_id, "entrega-1");
});

Deno.test(
  "entrega_id vazio, so espaco, ausente ou nao-texto e recusado",
  () => {
    // `""`, `0`, `false`, `null` e ausente eram os unicos que o `if (!entregaId)`
    // antigo ja recusava — o conjunto nao mudou, so o envelope.
    for (const id of ["", 0, false, null, undefined]) {
      assertEquals(paths({ entrega_id: id }), ["entrega_id"], String(id));
    }
    assertEquals(paths({}), ["entrega_id"]);
    // `"   "` passava pelo `if (!entregaId)` por ser truthy e morria no 500 do
    // uuid invalido: virar 422 muda o formato de uma falha que ja existia.
    assertEquals(paths({ entrega_id: "   " }), ["entrega_id"]);
    for (const id of [12345, {}, [], true]) {
      assertEquals(
        paths({ entrega_id: id }),
        ["entrega_id"],
        JSON.stringify(id),
      );
    }
  },
);

Deno.test("um problema por campo, sem path repetido", () => {
  // `.trim().min(1)` em vez de `min(1)` + `.refine(soEspacos)`: dois objetos em
  // `fields[]` com o mesmo `path` fariam o front mostrar duas mensagens para um
  // campo so.
  assertEquals(paths({ entrega_id: "   " }).length, 1);
  assertEquals(paths({ entrega_id: "" }).length, 1);
});

Deno.test("corpo que nao e objeto e recusado na raiz", () => {
  for (const corpo of [null, "texto", "   ", 7, true, []]) {
    assertEquals(paths(corpo), [""], JSON.stringify(corpo) ?? String(corpo));
  }
});

Deno.test("fase de qualquer tipo continua aceita", () => {
  // `fasesDoEnvio` so testa `if (faseInformada)` e converte com `String(...)`:
  // tipar o campo recusaria corpo que hoje passa.
  for (const fase of ["coletado", 123, {}, [], null, true, "   "]) {
    assertEquals(
      v1.safeParse({ ...VALIDO, fase }).success,
      true,
      JSON.stringify(fase) ?? String(fase),
    );
  }
  // `fase` ausente segue valido: `ZodUnknown` aceita a chave ausente.
  assertEquals(v1.safeParse(VALIDO).success, true);
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // O gatilho `entregas_notify_client_status` manda o corpo montado pelo pg_net
  // e o handler so le `entrega_id` e `fase`: `.passthrough()` mantem o resto
  // passando, como sempre passou.
  const r = v1.safeParse({
    ...VALIDO,
    status: "em_rota",
    old_status: "coletado",
    chave_que_ninguem_le: { profundo: [1, 2, 3] },
  });
  assertEquals(r.success, true);
  if (r.success) {
    assertEquals((r.data as Record<string, unknown>).status, "em_rota");
  }
});

/**
 * Chamada real ao handler. `INTERNAL_FN_SECRET` e setado aqui, e nao no topo do
 * arquivo, porque `requireInternalSecret` le o env a cada chamada: assim a
 * ordem de avaliacao dos modulos de teste da pasta nao muda o resultado.
 *
 * O `fetch` falso devolve `[]` em tudo, entao `feature_flags` nao traz
 * `is_enabled:true` e o handler para no `skipped:"flag_desligada"` logo depois
 * da validacao — que e exatamente o cenario da ressalva registrada em
 * `contract.ts`.
 */
async function chamar(corpo: unknown) {
  Deno.env.set("INTERNAL_FN_SECRET", "segredo-de-teste");
  Deno.env.set("SUPABASE_URL", "https://teste.supabase.co");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-de-teste");
  const original = globalThis.fetch;
  globalThis.fetch = (() =>
    Promise.resolve(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: {
          "content-type": "application/json",
          "content-range": "0-0/0",
        },
      }),
    )) as typeof fetch;
  try {
    const req = new Request("https://teste.local/", {
      method: "POST",
      headers: {
        "x-internal-secret": "segredo-de-teste",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(corpo),
    });
    const res = await handler(req);
    const texto = await res.clone().text();
    let json: unknown = null;
    try {
      json = texto ? JSON.parse(texto) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json, texto };
  } finally {
    globalThis.fetch = original;
  }
}

Deno.test({
  name: "handler: corpo invalido sai 422 no envelope unico",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const res = await chamar({ entrega_id: "   " });
    assertEquals(res.status, 422);
    const erro = res.json as {
      code: string;
      fields: { path: string; code: string }[];
      version: string;
    };
    assertEquals(erro.code, "VALIDATION_FAILED");
    assertEquals(
      erro.fields.map((f) => f.path),
      ["entrega_id"],
    );
    assertEquals(erro.version, "v1");
  },
});

Deno.test({
  name: "handler: menor corpo valido nao e recusado pelo schema",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    const res = await chamar(VALIDO);
    assert(
      res.status !== 422,
      `schema recusou o proprio payload minimo: ${res.texto.slice(0, 200)}`,
    );
  },
});

Deno.test({
  name: "handler: sem identidade a resposta e 401, nao 422",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    // A validacao fica DEPOIS da auth de proposito: quem nao prova identidade
    // nao recebe um 422 que confirmaria o formato esperado.
    Deno.env.set("INTERNAL_FN_SECRET", "segredo-de-teste");
    const req = new Request("https://teste.local/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entrega_id: "   " }),
    });
    const res = await handler(req);
    assertEquals(res.status, 401);
    await res.body?.cancel();
  },
});

Deno.test({
  name: "ressalva medida: com a flag desligada, corpo invalido deixa de ser 200",
  sanitizeOps: false,
  sanitizeResources: false,
  async fn() {
    // Medido em 2026-12-26 (A/B): com `whatsapp_notifications_enabled`
    // DESLIGADA, `{"entrega_id":12345}` respondia
    // `200 {"success":true,"skipped":"flag_desligada"}` porque o handler
    // retornava antes de tocar `entregas`. Com o schema ligado responde 422. A
    // flag esta LIGADA no banco oficial hoje, entao em producao nada muda — e o
    // chamador real e o gatilho, que manda uuid. Fica aqui para a mudanca ser
    // versionada, e nao so um comentario.
    const valido = await chamar(VALIDO);
    assertEquals(valido.status, 200);
    assertEquals(
      (valido.json as { skipped?: string }).skipped,
      "flag_desligada",
    );
    const invalido = await chamar({ entrega_id: 12345 });
    assertEquals(invalido.status, 422);
  },
});
