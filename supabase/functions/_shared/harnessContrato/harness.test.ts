/**
 * Teste do proprio harness (etapas 085 e 086). Se `invoke` ou a assercao
 * estiverem errados, todo o resto da fase de contratos mente — por isso o
 * harness tem prova propria antes de ser usado pelas funcoes.
 */
import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { invoke } from "./invoke.ts";
import { expectContractError, lerErroDeContrato } from "./expectContractError.ts";

const ENVELOPE = {
  code: "VALIDATION_FAILED",
  message: "campo invalido",
  fields: [{ path: "estado_destino", code: "invalid_type", message: "UF invalida" }],
  version: "v1",
  requestId: "req-1",
};

function handlerDevolvendo(envelope: unknown, status: number) {
  return () =>
    Promise.resolve(
      new Response(JSON.stringify(envelope), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    );
}

Deno.test("invoke entrega metodo, corpo JSON, query e headers ao handler", async () => {
  let visto: { metodo: string; corpo: unknown; q: string | null; h: string | null } | null = null;
  const res = await invoke(
    (req) => {
      return (async () => {
        visto = {
          metodo: req.method,
          corpo: await req.json(),
          q: new URL(req.url).searchParams.get("x"),
          h: req.headers.get("x-teste"),
        };
        return new Response(JSON.stringify({ ok: true }), {
          headers: { "Content-Type": "application/json" },
        });
      })();
    },
    {
      method: "post",
      body: { a: 1 },
      query: { x: "y" },
      headers: { "X-Teste": "abc" },
    },
  );
  assertEquals(visto, { metodo: "POST", corpo: { a: 1 }, q: "y", h: "abc" });
  assertEquals(res.status, 200);
  assertEquals(res.json, { ok: true });
});

Deno.test("invoke passa string crua e semCorpo nao manda corpo", async () => {
  let recebido = "";
  await invoke((req) => {
    return req.text().then((t) => {
      recebido = t;
      return new Response(null, { status: 204 });
    });
  }, { body: "{quebrado" });
  assertEquals(recebido, "{quebrado");

  const res = await invoke((req) => {
    return Promise.resolve(new Response(String(req.body === null), { status: 200 }));
  }, { semCorpo: true });
  assertEquals(res.texto, "true");
});

Deno.test("invoke nao inventa JSON quando a resposta e texto puro", async () => {
  const res = await invoke(() => Promise.resolve(new Response("nao-e-json", { status: 502 })));
  assertEquals(res.status, 502);
  assertEquals(res.json, null);
  assertEquals(res.texto, "nao-e-json");
});

Deno.test("lerErroDeContrato aceita o envelope completo", () => {
  const erro = lerErroDeContrato({
    status: 422,
    headers: new Headers(),
    json: ENVELOPE,
    texto: JSON.stringify(ENVELOPE),
  });
  assertEquals(erro.code, "VALIDATION_FAILED");
  assertEquals(erro.fields[0].path, "estado_destino");
});

Deno.test("lerErroDeContrato recusa envelope incompleto ou codigo fora do catalogo", () => {
  const base = { status: 422, headers: new Headers(), texto: "{}" };
  assertThrows(() => lerErroDeContrato({ ...base, json: null }), Error, "nao e JSON");
  assertThrows(
    () => lerErroDeContrato({ ...base, json: { ...ENVELOPE, code: "CODIGO_INVENTADO" } }),
    Error,
    "fora do catalogo",
  );
  assertThrows(
    () => lerErroDeContrato({ ...base, json: { ...ENVELOPE, fields: undefined } }),
    Error,
    "fields",
  );
  assertThrows(
    () => lerErroDeContrato({ ...base, json: { ...ENVELOPE, requestId: 7 } }),
    Error,
    "requestId",
  );
});

Deno.test("expectContractError confere status, code e fields", async () => {
  const res = await invoke(handlerDevolvendo(ENVELOPE, 422));
  expectContractError(res, { code: "VALIDATION_FAILED", fields: ["estado_destino"] });

  const outro = await invoke(handlerDevolvendo({ ...ENVELOPE, code: "INTERNAL_ERROR" }, 500));
  assertThrows(
    () => expectContractError(outro, { status: 500, code: "VALIDATION_FAILED" }),
    Error,
    "esperado 'VALIDATION_FAILED'",
  );

  const semCampo = await invoke(handlerDevolvendo(ENVELOPE, 422));
  assertThrows(
    () => expectContractError(semCampo, { code: "VALIDATION_FAILED", fields: ["peso_kg"] }),
    Error,
    "nao tem 'peso_kg'",
  );
});

Deno.test("expectContractError pega status incoerente com o catalogo", async () => {
  const res = await invoke(handlerDevolvendo(ENVELOPE, 200));
  assertThrows(() => expectContractError(res, { code: "VALIDATION_FAILED" }), Error, "Status 200");
});
