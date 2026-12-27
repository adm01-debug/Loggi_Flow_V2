/**
 * Etapa 067: `check-rate-limit` só checava "é vazio?".
 *
 * `endpoint` vira chave do ledger e é ecoado no log — texto livre com quebra
 * de linha injeta linha falsa. `ip_address` sem formato entrava na chave.
 *
 * Os casos são os mesmos de quando a recusa era a função `validarPedido` em
 * `index.ts`: agora quem recusa é o schema `v1` de `./contract.ts`, ligado ao
 * handler. Os três últimos testes são a outra metade da prova — o que era
 * ACEITO continua aceito.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { MAX_ENDPOINT, v1 } from "./contract.ts";

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

Deno.test("pedido válido passa e normaliza o endpoint", () => {
  const r = v1.safeParse({
    ip_address: "203.0.113.9",
    endpoint: "  predict-delays ",
  });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.endpoint, "predict-delays");
});

Deno.test("IPv6 é aceito", () => {
  assertEquals(
    v1.safeParse({ ip_address: "2001:db8::1", endpoint: "login" }).success,
    true,
  );
});

Deno.test("IP inválido é recusado, com um único erro no campo", () => {
  for (const ip of ["", "999.1.1.1", "abc", "203.0.113.9\nX", "x".repeat(46)]) {
    assertEquals(
      caminhos({ ip_address: ip, endpoint: "login" }),
      ["ip_address"],
      `deveria recusar só em ip_address: ${JSON.stringify(ip)}`,
    );
  }
});

Deno.test("endpoint com quebra de linha é recusado (injeção de log)", () => {
  assertEquals(
    caminhos({ ip_address: "203.0.113.9", endpoint: "login\nINFO falso" }),
    ["endpoint"],
  );
});

Deno.test("endpoint maiúsculo ou curto demais é recusado", () => {
  assertEquals(caminhos({ ip_address: "203.0.113.9", endpoint: "Login" }), [
    "endpoint",
  ]);
  assertEquals(caminhos({ ip_address: "203.0.113.9", endpoint: "a" }), [
    "endpoint",
  ]);
});

Deno.test("endpoint acima de 120 é recusado", () => {
  assertEquals(
    caminhos({
      ip_address: "203.0.113.9",
      endpoint: "a".repeat(MAX_ENDPOINT + 1),
    }),
    ["endpoint"],
  );
});

Deno.test("user_id não-uuid é recusado", () => {
  assertEquals(
    caminhos({ ip_address: "203.0.113.9", endpoint: "login", user_id: "abc" }),
    ["user_id"],
  );
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", [1]]) {
    assertEquals(v1.safeParse(corpo).success, false);
  }
});

// --- o que já era aceito continua aceito ---

Deno.test("user_id null e ausente continuam aceitos", () => {
  // O handler testava `!== undefined && !== null` antes de olhar o formato e
  // gravava `null` nos dois casos: `.nullish()`, nunca `.optional()`.
  assertEquals(
    v1.safeParse({
      ip_address: "203.0.113.9",
      endpoint: "login",
      user_id: null,
    }).success,
    true,
  );
  assertEquals(
    v1.safeParse({ ip_address: "203.0.113.9", endpoint: "login" }).success,
    true,
  );
});

Deno.test("campo extra não derruba a requisição", () => {
  // O handler lê só os três campos. O smoke test desta função manda `__fuzz__`.
  assertEquals(
    v1.safeParse({
      ip_address: "203.0.113.9",
      endpoint: "login",
      __fuzz__: true,
    }).success,
    true,
  );
});

Deno.test("endpoint de 120 com espaço sobrando continua aceito", () => {
  // O teto mede o texto APARADO, como `corpo.endpoint.trim()` media.
  assertEquals(
    v1.safeParse({
      ip_address: "203.0.113.9",
      endpoint: ` ${"a".repeat(MAX_ENDPOINT)} `,
    }).success,
    true,
  );
});
