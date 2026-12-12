import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseWebhookStatusInput } from "./parse.ts";

Deno.test("parse: redeliver exige delivery_id", () => {
  const resultado = parseWebhookStatusInput({
    action: "redeliver",
    data: { delivery_id: "d1" },
  });
  assertEquals(resultado, { action: "redeliver", data: { delivery_id: "d1" } });
});

Deno.test("parse: redeliver sem data nao passa", () => {
  assertThrows(() => parseWebhookStatusInput({ action: "redeliver" }));
});

Deno.test("parse: acao desconhecida nao passa", () => {
  assertThrows(() => parseWebhookStatusInput({ action: "reenviar_tudo" }));
});
