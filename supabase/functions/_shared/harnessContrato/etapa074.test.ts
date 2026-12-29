// Etapa 074: endpoints que nao leem corpo recusam body inesperado.
// Antes, `{ persist: false }` mandado na query errada era ignorado em silencio
// e o chamador achava que a opcao tinha valido.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler as dbHealthSnapshot } from "../../db-health-snapshot/index.ts";
import { handler as dbHealthWeekly } from "../../db-health-weekly-report/index.ts";
import { handler as dbRegressionMonitor } from "../../db-regression-monitor/index.ts";
import { handler as accuracyMeta } from "../../accuracy-meta-monitor/index.ts";
import { handler as nexusAutoHealing } from "../../nexus-auto-healing/index.ts";

const FUNCOES = [
  ["db-health-snapshot", dbHealthSnapshot],
  ["db-health-weekly-report", dbHealthWeekly],
  ["db-regression-monitor", dbRegressionMonitor],
  ["accuracy-meta-monitor", accuracyMeta],
  ["nexus-auto-healing", nexusAutoHealing],
] as const;

const ENV: Record<string, string> = {
  INTERNAL_FN_SECRET: "segredo-interno-de-teste",
  SUPABASE_URL: "http://127.0.0.1:9",
  SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
};

function comEnv<T>(fn: () => Promise<T>): Promise<T> {
  for (const [k, v] of Object.entries(ENV)) Deno.env.set(k, v);
  return fn().finally(() => {
    for (const k of Object.keys(ENV)) Deno.env.delete(k);
  });
}

function posta(nome: string, body?: string) {
  return new Request(`http://local/${nome}`, {
    method: "POST",
    headers: { "x-internal-secret": ENV.INTERNAL_FN_SECRET },
    body,
  });
}

for (const [nome, handler] of FUNCOES) {
  Deno.test(`${nome}: body com chave desconhecida vira 422`, () =>
    comEnv(async () => {
      const res = await handler(
        posta(nome, JSON.stringify({ persist: false })),
      );
      assertEquals(res.status, 422);
      const corpo = await res.json();
      assertEquals(corpo.code, "VALIDATION_FAILED");
      assertEquals(corpo.fields[0].path, "body");
      assert(String(corpo.message).includes("persist"));
    }),
  );

  Deno.test(
    `${nome}: body ausente, vazio, {} e null passam da guarda (chega na auth)`,
    async () => {
      for (const body of [undefined, "", "   ", "{}", "null"]) {
        const res = await handler(posta(nome, body));
        assertEquals(
          res.status,
          401,
          `body ${JSON.stringify(body)} nao chegou na auth`,
        );
      }
    },
  );

  Deno.test(`${nome}: body que nao e objeto JSON vira 422`, () =>
    comEnv(async () => {
      for (const body of ["{quebrado", "[1,2]", '"texto"', "42"]) {
        const res = await handler(posta(nome, body));
        assertEquals(res.status, 422, `body ${body} deveria ser recusado`);
        assertEquals((await res.json()).fields[0].path, "body");
      }
    }),
  );
}

Deno.test("recusarCorpoInesperado: regras puras", async () => {
  const { recusarCorpoInesperado } =
    await import("../../_shared/corpoVazio.ts");
  const h = { "Access-Control-Allow-Origin": "https://loggi.gift.app.br" };
  const req = (body?: string) =>
    new Request("http://local/x", { method: "POST", headers: h, body });

  for (const body of [undefined, "", "  ", "{}", "null"]) {
    assertEquals(await recusarCorpoInesperado(req(body), h), null);
  }
  const res = await recusarCorpoInesperado(req('{"persist":true}'), h);
  assertEquals(res?.status, 422);
  const envelope = await res!.json();
  assertEquals(envelope.code, "VALIDATION_FAILED");
  assertEquals(envelope.fields, [
    {
      path: "body",
      code: "unrecognized_keys",
      message: envelope.message,
    },
  ]);
  assertEquals(envelope.version, "v1");
  assert(
    typeof envelope.requestId === "string" && envelope.requestId.length > 0,
  );
  assertEquals(
    res!.headers.get("Access-Control-Allow-Origin"),
    h["Access-Control-Allow-Origin"],
  );
});
