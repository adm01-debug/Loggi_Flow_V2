import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { paraV2 } from "./webhookV2.ts";
import { ContractFailure } from "./errors.ts";

function recusa(fn: () => unknown): ContractFailure {
  try {
    fn();
  } catch (erro) {
    if (erro instanceof ContractFailure) return erro;
    throw erro;
  }
  throw new Error("esperava ContractFailure");
}

Deno.test("v1 do carrier e traduzido e mantem o id do evento", () => {
  const evento = paraV2(
    "carrier",
    { eventId: "evt-1", event: "delivered", occurredAt: "2026-12-23T10:00:00Z", data: { status: "delivered" } },
    "v1",
  );
  assertEquals(evento.version, "v2");
  assertEquals(evento.event_id, "evt-1");
  assertEquals(evento.event_type, "delivered");
  assertEquals(evento.occurred_at, "2026-12-23T10:00:00Z");
  assertEquals(evento.payload, { status: "delivered" });
});

Deno.test("v1 com data sem fuso cai no instante de chegada, nao recusa", () => {
  // Etapa 108: recusar o evento inteiro porque a data veio sem fuso e pior que
  // processar com a data de chegada — o corpo do parceiro nao e alteravel.
  const evento = paraV2(
    "rodonaves",
    { dataOcorrencia: "2026-12-23 10:00:00", id: "x" },
    "v1",
  );
  assertEquals(evento.occurred_at.endsWith("Z"), true);
  assertEquals(new Date(evento.occurred_at).getUTCFullYear() >= 2026, true);
});

Deno.test("v1 sem nenhuma data assume o instante de chegada", () => {
  const antes = Date.now();
  const evento = paraV2("lalamove", { orderId: "abc" }, "v1");
  // Nao recusa: a Evolution API e os webhooks de parceiro mandam corpo sem
  // data, e recusar seria recusar trafego legitimo (etapa 108 mediu o 500).
  assertEquals(evento.occurred_at.endsWith("Z"), true);
  assert(new Date(evento.occurred_at).getTime() >= antes - 1000);
});

Deno.test("data com espaco no lugar do T e normalizada", () => {
  const evento = paraV2("nexus", { created_at: "2026-12-23 10:00:00Z" }, "v1");
  assertEquals(evento.occurred_at, "2026-12-23T10:00:00Z");
});

Deno.test("v2 passa direto", () => {
  const corpo = {
    version: "v2",
    occurred_at: "2026-12-23T10:00:00-03:00",
    event_id: "e-9",
    event_type: "rodonaves.status_updated",
    payload: { status: "entregue" },
  };
  const evento = paraV2("rodonaves", corpo, "v2");
  assertEquals(evento.event_id, "e-9");
  assertEquals(evento.payload, { status: "entregue" });
});

Deno.test("v2 com version errada e recusado", () => {
  const erro = recusa(() =>
    paraV2("carrier", { version: "v1", occurred_at: "2026-12-23T10:00:00Z" }, "v2"),
  );
  assertEquals(erro.code, "VALIDATION_FAILED");
});

Deno.test("parceiro sem adaptador v1 nao finge sucesso", () => {
  const erro = recusa(() => paraV2("desconhecido", { occurred_at: "2026-12-23T10:00:00Z" }, "v1"));
  assertEquals(erro.code, "UNSUPPORTED_VERSION");
});

Deno.test("erro de valor invalido nao vaza como excecao solta", () => {
  assertThrows(
    () => paraV2("carrier", { version: "v9", occurred_at: "2026-12-23T10:00:00Z" }, "v2"),
    ContractFailure,
  );
});
