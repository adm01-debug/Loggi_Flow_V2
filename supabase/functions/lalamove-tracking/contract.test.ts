/**
 * Paridade do schema `v1` com o que o handler JA aceitava: `parse.ts`
 * (`requireString` com `ID_FORMAT`, teto 64) para os ids e o `switch` de
 * `index.ts` para `action`. Cada caso aqui foi medido antes contra
 * `parseOrderId`/`parseDriverId`; o que o schema muda e so o envelope da recusa.
 */
import {
  assertEquals,
  assert,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";
import { MAX_ID_LENGTH, parseOrderId } from "./parse.ts";

Deno.test("os tres corpos que o front manda passam", () => {
  for (const corpo of [
    { action: "test" },
    { action: "getOrderDetails", orderId: "1234567890123456789" },
    {
      action: "getDriverLocation",
      orderId: "1234567890123456789",
      driverId: "DRV-2026_0001",
    },
  ]) {
    assertEquals(v1.safeParse(corpo).success, true, JSON.stringify(corpo));
  }
});

Deno.test("id com espaco em volta continua aceito e sai aparado", () => {
  // Paridade medida: `parseOrderId({orderId:" ABC "})` devolve "ABC".
  assertEquals(parseOrderId({ orderId: " ABC " }), "ABC");
  const r = v1.safeParse({ action: "getOrderDetails", orderId: " ABC " });
  assertEquals(r.success, true);
  if (r.success && r.data.action === "getOrderDetails") {
    assertEquals(r.data.orderId, "ABC");
  }
});

Deno.test("id no teto de 64 passa; acima e recusado", () => {
  const noTeto = "1".repeat(MAX_ID_LENGTH);
  assertEquals(
    v1.safeParse({ action: "getOrderDetails", orderId: noTeto }).success,
    true,
  );
  const acima = v1.safeParse({
    action: "getOrderDetails",
    orderId: "1".repeat(MAX_ID_LENGTH + 1),
  });
  assertEquals(acima.success, false);
  if (!acima.success) {
    assertEquals(acima.error.issues[0].code, "too_big");
    assertEquals(acima.error.issues[0].path, ["orderId"]);
  }
});

Deno.test(
  "id vazio, so espaco ou fora do formato: um erro so, em orderId",
  () => {
    for (const orderId of ["", "   ", "../orders/1", "1/2", "1 2", ".1"]) {
      const r = v1.safeParse({ action: "getOrderDetails", orderId });
      assertEquals(r.success, false, JSON.stringify(orderId));
      if (!r.success) {
        assertEquals(r.error.issues.length, 1, JSON.stringify(orderId));
        assertEquals(r.error.issues[0].path, ["orderId"]);
      }
    }
  },
);

Deno.test("driverId ausente so aponta driverId", () => {
  const r = v1.safeParse({
    action: "getDriverLocation",
    orderId: "1234567890123456789",
  });
  assertEquals(r.success, false);
  if (!r.success) {
    assertEquals(r.error.issues.length, 1);
    assertEquals(r.error.issues[0].path, ["driverId"]);
  }
});

Deno.test("action ausente, de outro tipo, vazia ou nula aponta action", () => {
  for (const action of [undefined, 12345, "", null, " test "]) {
    const corpo: Record<string, unknown> = { orderId: "123" };
    if (action !== undefined) corpo.action = action;
    const r = v1.safeParse(corpo);
    assertEquals(r.success, false, String(action));
    if (!r.success) {
      assertEquals(r.error.issues[0].path, ["action"], String(action));
    }
  }
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(v1.safeParse(corpo).success, false, String(corpo));
  }
});

Deno.test("campo extra nao derruba: handler le campo por campo", () => {
  // `useSandbox` ainda chega de chamador antigo e e ignorado (`index.ts:133`).
  const r = v1.safeParse({
    action: "getOrderDetails",
    orderId: "123",
    useSandbox: true,
    __fuzz__: 1,
  });
  assert(r.success);
});
