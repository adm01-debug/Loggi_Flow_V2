/**
 * Testes do handler por HTTP real (etapa 051).
 *
 * O `smokeTest` original ficava ignorado na CI. Chamando o `handler` direto, o
 * fail-closed do HMAC e o limite de método rodam sempre. O teste de
 * `mapCarrierStatus` (P24, sem rede) fica preservado no fim.
 */
import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler, mapCarrierStatus } from "./index.ts";

function req(method: string, ip: string, headers: Record<string, string> = {}, body?: string) {
  return new Request("http://local/carrier", {
    method,
    headers: { "x-forwarded-for": ip, ...headers },
    body,
  });
}

Deno.test("carrier-webhook-receiver: OPTIONS responde 2xx", async () => {
  const res = await handler(req("OPTIONS", "198.51.100.31"));
  await res.text();
  assert([200, 204].includes(res.status), `status ${res.status}`);
});

Deno.test("carrier-webhook-receiver: POST sem assinatura recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.32", { "Content-Type": "application/json" },
    JSON.stringify({ carrier_id: "x", event_type: "delivered" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});

Deno.test("carrier-webhook-receiver: assinatura inválida recebe 401", async () => {
  const res = await handler(req("POST", "198.51.100.33", {
    "Content-Type": "application/json",
    "x-webhook-signature": "deadbeef",
  }, JSON.stringify({ carrier_id: "x", event_type: "delivered" })));
  await res.text();
  assert([401, 429].includes(res.status), `status ${res.status}`);
});

// P24: mapeamento de status do webhook genérico -> enum entrega_status (sem rede)
Deno.test("mapCarrierStatus: mapeia status genéricos para o enum entrega_status", () => {
  assertEquals(mapCarrierStatus("DELIVERED"), "entregue");
  assertEquals(mapCarrierStatus("entregue"), "entregue");
  assertEquals(mapCarrierStatus("em transito"), "em_transito");
  assertEquals(mapCarrierStatus("out_for_delivery"), "saiu_entrega");
  assertEquals(mapCarrierStatus("despachado"), "despachado");
  assertEquals(mapCarrierStatus("finalizada"), "finalizado");
  assertEquals(mapCarrierStatus("ocorrencia registrada"), "ocorrencia");
  assertEquals(mapCarrierStatus("aguardando_producao"), "aguardando_producao");
  assertEquals(mapCarrierStatus("algo-desconhecido"), null);
});