/**
 * Etapa 067: `check-rate-limit` só checava "é vazio?".
 *
 * `endpoint` vira chave do ledger e é ecoado no log — texto livre com quebra
 * de linha injeta linha falsa. `ip_address` sem formato entrava na chave.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validarPedido } from "./index.ts";

Deno.test("pedido válido passa e normaliza o endpoint", () => {
  const r = validarPedido({ ip_address: "203.0.113.9", endpoint: "  predict-delays " });
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.pedido.endpoint, "predict-delays");
});

Deno.test("IPv6 é aceito", () => {
  const r = validarPedido({ ip_address: "2001:db8::1", endpoint: "login" });
  assertEquals(r.ok, true);
});

Deno.test("IP inválido é recusado", () => {
  for (const ip of ["", "999.1.1.1", "abc", "203.0.113.9\nX", "x".repeat(46)]) {
    const r = validarPedido({ ip_address: ip, endpoint: "login" });
    assertEquals(r.ok, false, `deveria recusar: ${JSON.stringify(ip)}`);
  }
});

Deno.test("endpoint com quebra de linha é recusado (injeção de log)", () => {
  const r = validarPedido({ ip_address: "203.0.113.9", endpoint: "login\nINFO falso" });
  assertEquals(r.ok, false);
});

Deno.test("endpoint maiúsculo ou curto demais é recusado", () => {
  assertEquals(validarPedido({ ip_address: "203.0.113.9", endpoint: "Login" }).ok, false);
  assertEquals(validarPedido({ ip_address: "203.0.113.9", endpoint: "a" }).ok, false);
});

Deno.test("endpoint acima de 120 é recusado", () => {
  assertEquals(validarPedido({ ip_address: "203.0.113.9", endpoint: "a".repeat(121) }).ok, false);
});

Deno.test("user_id não-uuid é recusado", () => {
  assertEquals(
    validarPedido({ ip_address: "203.0.113.9", endpoint: "login", user_id: "abc" }).ok,
    false,
  );
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", [1]]) {
    assertEquals(validarPedido(corpo).ok, false);
  }
});