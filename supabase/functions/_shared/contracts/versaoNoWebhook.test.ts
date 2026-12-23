import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolverVersao } from "./versaoNoWebhook.ts";
import { definirRelogio } from "./version.ts";

const CORPO_V1 = {
  eventId: "evt-1",
  occurredAt: "2026-03-01T10:00:00Z",
  event_type: "entregue",
};

Deno.test("etapa 121: sem versao pedida, v1 e aceito e normalizado para v2", () => {
  const r = resolverVersao(new Request("https://x.test/fn"), "rodonaves", {
    ...CORPO_V1,
  });
  assert(r.negociacao.aceita);
  assertEquals(r.emV2, false);
  assertEquals((r.payload as { version: string }).version, "v2");
  assertEquals((r.payload as { event_id: string }).event_id, "evt-1");
});

Deno.test("etapa 121: v2 explicito passa direto", () => {
  const corpo = {
    version: "v2",
    occurred_at: "2026-03-01T10:00:00Z",
    event_id: "evt-2",
    event_type: "entregue",
    payload: {},
  };
  const r = resolverVersao(
    new Request("https://x.test/fn?v=2"),
    "rodonaves",
    corpo,
  );
  assert(r.negociacao.aceita);
  assert(r.emV2);
  assertEquals((r.payload as { event_id: string }).event_id, "evt-2");
});

Deno.test("etapa 121: ?v=2 e ?v=v2 pedem a mesma versao", () => {
  const curto = resolverVersao(new Request("https://x.test/fn?v=2"), "carrier", {
    version: "v2",
    occurred_at: "2026-03-01T10:00:00Z",
    event_id: "a",
    event_type: "x",
    payload: {},
  });
  const longo = resolverVersao(
    new Request("https://x.test/fn?v=v2"),
    "carrier",
    {
      version: "v2",
      occurred_at: "2026-03-01T10:00:00Z",
      event_id: "a",
      event_type: "x",
      payload: {},
    },
  );
  assert(curto.emV2);
  assert(longo.emV2);
  assertEquals(curto.negociacao.version, longo.negociacao.version);
});

Deno.test("etapa 121: v9 e recusada", () => {
  const r = resolverVersao(
    new Request("https://x.test/fn?v=v9"),
    "carrier",
    { ...CORPO_V1 },
  );
  assertEquals(r.negociacao.aceita, false);
  assertEquals(r.negociacao.aposentada, undefined);
});

Deno.test("etapa 122: rodonaves v1 depois do sunset e aposentada com Link", () => {
  definirRelogio(() => new Date("2027-04-01T00:00:00Z"));
  const v1 = resolverVersao(new Request("https://x.test/fn?v=v1"), "rodonaves", {
    ...CORPO_V1,
  });
  assertEquals(v1.negociacao.aceita, false);
  assertEquals(v1.negociacao.aposentada, true);
  assertEquals(v1.negociacao.headers.Sunset, "2027-03-31");
});

Deno.test("etapa 122: carrier nao tem sunset e segue aceitando v1", () => {
  definirRelogio(() => new Date("2030-01-01T00:00:00Z"));
  const r = resolverVersao(new Request("https://x.test/fn?v=v1"), "carrier", {
    ...CORPO_V1,
  });
  assert(r.negociacao.aceita);
});
