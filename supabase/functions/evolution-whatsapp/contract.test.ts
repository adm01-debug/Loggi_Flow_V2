/** Contrato v1 do `evolution-whatsapp` — etapa 048. */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { acaoDesconhecida, v1 } from "./contract.ts";

function ok(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
  return r.data;
}

Deno.test("send_text valido passa", () => {
  const d = ok({
    action: "send_text",
    data: { instance: "promo", phone: "5511999999999", message: "ola" },
  });
  assertEquals(d.action, "send_text");
});

Deno.test("send_text sem message recusa apontando data.message", () => {
  const r = v1.safeParse({
    action: "send_text",
    data: { instance: "promo", phone: "5511999999999" },
  });
  assertEquals(r.success, false);
  if (!r.success) {
    assertEquals(
      r.error.issues.map((i) => i.path.join(".")).includes("data.message"),
      true,
      JSON.stringify(r.error.issues.map((i) => i.path.join("."))),
    );
  }
});

Deno.test("send_cotacao aceita so instance e phone", () => {
  const d = ok({
    action: "send_cotacao",
    data: { instance: "promo", phone: "5511999999999" },
  });
  assertEquals(d.action, "send_cotacao");
});

Deno.test("list_instances passa sem data", () => {
  const d = ok({ action: "list_instances" });
  assertEquals(d.action, "list_instances");
});

Deno.test("check_status aceita data opcional", () => {
  const d = ok({ action: "check_status", data: { instance: "promo" } });
  assertEquals(d.action, "check_status");
});

Deno.test("acao desconhecida e detectada (vira 422 com fields[action])", () => {
  assertEquals(acaoDesconhecida({ action: "delete_everything" }), true);
  assertEquals(acaoDesconhecida({}), true);
  assertEquals(acaoDesconhecida(null), true);
  assertEquals(acaoDesconhecida({ action: "send_text" }), false);
});

Deno.test("acao desconhecida nao passa no schema", () => {
  assertEquals(v1.safeParse({ action: "x" }).success, false);
});