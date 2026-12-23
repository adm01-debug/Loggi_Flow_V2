import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { negociarVersao, definirRelogio } from "./version.ts";

const req = (versao?: string) =>
  new Request(`https://x.test/fn${versao ? `?v=${versao}` : ""}`);

Deno.test("sem pedido usa a primeira versao aceita", () => {
  const r = negociarVersao(req(), ["v2", "v1"]);
  assertEquals(r.version, "v2");
  assert(r.aceita);
  assertEquals(r.headers, {});
});

Deno.test("versao inexistente e recusada", () => {
  const r = negociarVersao(req("v9"), ["v2", "v1"]);
  assertEquals(r.aceita, false);
  assertEquals(r.aposentada, undefined);
});

Deno.test("depreciada antes do sunset funciona e anuncia", () => {
  definirRelogio(() => new Date("2026-01-01T00:00:00Z"));
  const r = negociarVersao(req("v1"), ["v2", "v1"], {
    v1: { sunset: "2027-03-31", sucessora: "https://x.test/fn?v=2" },
  });
  assert(r.aceita);
  assertEquals(r.aposentada, false);
  assertEquals(r.headers.Sunset, "2027-03-31");
});

Deno.test("depois do sunset a versao e aposentada", () => {
  definirRelogio(() => new Date("2027-04-01T00:00:00Z"));
  const r = negociarVersao(req("v1"), ["v2", "v1"], {
    v1: { sunset: "2027-03-31", sucessora: "https://x.test/fn?v=2" },
  });
  assertEquals(r.aceita, false);
  assertEquals(r.aposentada, true);
  assertEquals(r.headers.Link, '<https://x.test/fn?v=2>; rel="successor-version"');
});

Deno.test("cabecalho vence a query", () => {
  const r = negociarVersao(
    new Request("https://x.test/fn?v=v1", { headers: { "x-contract-version": "v2" } }),
    ["v2", "v1"],
  );
  assertEquals(r.version, "v2");
});
