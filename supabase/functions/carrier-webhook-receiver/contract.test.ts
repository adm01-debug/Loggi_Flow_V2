// Contrato v1 do `carrier-webhook-receiver` (etapa 037).
// Roda com: deno test -A supabase/functions/carrier-webhook-receiver/contract.test.ts
import { assert, assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { v1 } from "./contract.ts";

function erroDe(corpo: unknown): string | null {
  const r = v1.safeParse(corpo);
  return r.success ? null : r.error.issues[0].path.join(".");
}

Deno.test("037: aceita o payload minimo que o handler ja consumia", () => {
  const r = v1.safeParse({ carrier_id: "RTE", event_type: "in_transit" });
  assert(r.success);
});

Deno.test("037: recusa corpo sem carrier_id ou com ele curto demais", () => {
  assertEquals(erroDe({ event_type: "in_transit" }), "carrier_id");
  assertEquals(erroDe({ carrier_id: "R", event_type: "in_transit" }), "carrier_id");
});

Deno.test("037: recusa event_type ausente ou com menos de 3 caracteres", () => {
  assertEquals(erroDe({ carrier_id: "RTE" }), "event_type");
  assertEquals(erroDe({ carrier_id: "RTE", event_type: "ok" }), "event_type");
});

Deno.test("037: event_type e livre — status novo de transportadora passa", () => {
  // Fechar em enum recusaria vocabulario que a traducao canonica ainda nao viu.
  const r = v1.safeParse({ carrier_id: "LOG", event_type: "status_nunca_visto" });
  assert(r.success);
});

Deno.test("037: chaves extras passam (passthrough) e chegam ao handler", () => {
  const r = v1.safeParse({
    carrier_id: "RTE",
    event_type: "delivered",
    descricao: "Recebido pela portaria",
    recebedor: "Maria",
    entregue_em: "2026-12-19T10:00:00Z",
  });
  assert(r.success);
  if (r.success) assertEquals(r.data.recebedor, "Maria");
});

Deno.test("037: payload acima de 64 KB e recusado", () => {
  const grande = { texto: "x".repeat(65 * 1024) };
  assertEquals(
    erroDe({ carrier_id: "RTE", event_type: "in_transit", payload: grande }),
    "payload",
  );
});

Deno.test("037: timestamp aceita string ISO e numero, nao objeto", () => {
  assert(v1.safeParse({ carrier_id: "RTE", event_type: "x1y", timestamp: "2026-12-19" }).success);
  assert(v1.safeParse({ carrier_id: "RTE", event_type: "x1y", timestamp: 1766100000 }).success);
  assertEquals(
    erroDe({ carrier_id: "RTE", event_type: "x1y", timestamp: { a: 1 } }),
    "timestamp",
  );
});
