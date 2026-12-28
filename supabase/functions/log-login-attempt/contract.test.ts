/**
 * Contrato v1 do `log-login-attempt`: o que o schema RECUSA e, principalmente,
 * o que ele continua ACEITANDO.
 *
 * Este arquivo e a rede de protecao que faltava. Medido antes de escreve-lo: a
 * pasta so tinha `index_test.ts`, smoke contra URL real que fica `ignored` sem
 * `SMOKE_URL` (execucao: `ok | 0 passed | 1 ignored`), e os casos genericos do
 * harness nao exercitam campo nenhum. Resultado: as recusas por campo
 * (`email` vazio, `success` nao-boolean) nao tinham UM caso automatizado, e
 * qualquer aperto acidental no schema — um `.max()`, um `.strict()` — passaria
 * verde.
 *
 * A referencia de "o que era aceito" e o handler antes da ligacao
 * (`git show HEAD~:.../index.ts`), cuja guarda inteira era
 * `if (!email || typeof success !== "boolean")` sobre
 * `typeof corpo?.email === "string" ? corpo.email.trim() : ""`.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

/** Codigos de erro do Zod por caminho, para provar QUAL recusa e qual. */
function codigos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => `${i.path.join(".")}:${i.code}`);
}

// --- o menor corpo valido nao e recusado ---

Deno.test("menor corpo valido passa e entrega o email aparado", () => {
  const r = v1.safeParse({ email: "  user@example.com ", success: false });
  assertEquals(r.success, true);
  // Mesmo texto que o `corpo.email.trim()` do handler antigo entregava ao insert.
  if (r.success) assertEquals(r.data.email, "user@example.com");
});

// --- recusa por campo, um erro por campo ---

Deno.test("email ausente, vazio ou so-espacos e recusado so em email", () => {
  for (const corpo of [
    { success: true },
    { email: "", success: true },
    { email: "   ", success: true },
  ]) {
    assertEquals(
      caminhos(corpo),
      ["email"],
      `deveria recusar so em email: ${JSON.stringify(corpo)}`,
    );
  }
  // `.trim().min(1)` mede o texto APARADO: os dois casos saem como `too_small`,
  // nunca dois objetos em `fields[]` com o mesmo path.
  assertEquals(codigos({ email: "   ", success: true }), ["email:too_small"]);
});

Deno.test("email com tipo trocado e recusado so em email", () => {
  for (const valor of [12345, null, true, { a: 1 }, ["a@b"]]) {
    assertEquals(
      caminhos({ email: valor, success: true }),
      ["email"],
      `deveria recusar so em email: ${JSON.stringify(valor)}`,
    );
  }
  assertEquals(codigos({ email: 12345, success: true }), [
    "email:invalid_type",
  ]);
});

Deno.test("success nao-boolean e recusado so em success", () => {
  // Medido no handler antigo: `typeof success !== "boolean"` ja recusava texto,
  // numero e null. Nada de coercao a reproduzir.
  for (const valor of ["true", "sim", 1, 0, null, []]) {
    assertEquals(
      caminhos({ email: "a@b.c", success: valor }),
      ["success"],
      `deveria recusar so em success: ${JSON.stringify(valor)}`,
    );
  }
  assertEquals(codigos({ email: "a@b.c", success: "sim" }), [
    "success:invalid_type",
  ]);
});

Deno.test("success ausente e recusado so em success", () => {
  assertEquals(caminhos({ email: "a@b.c" }), ["success"]);
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const corpo of [null, "texto", [1], 7]) {
    assertEquals(
      v1.safeParse(corpo).success,
      false,
      `deveria recusar: ${JSON.stringify(corpo)}`,
    );
  }
});

// --- o que ja era aceito continua aceito ---

Deno.test(
  "email de 500 caracteres continua aceito (sem teto inventado)",
  () => {
    // A funcao nunca mediu comprimento de `email` e le o corpo com `req.json()`
    // cru, sem teto de corpo de onde herdar limite: `.max()` aqui seria recusa
    // nova. Medido no handler antigo: ACEITO.
    const longo = `${"a".repeat(488)}@example.com`;
    assertEquals(longo.length, 500);
    assertEquals(v1.safeParse({ email: longo, success: true }).success, true);
  },
);

Deno.test(
  "user_agent e failure_reason de qualquer tipo continuam aceitos",
  () => {
    // O handler passa os dois pela funcao `texto()` (`index.ts:42-43`), que
    // devolve `null` para o que nao for texto com conteudo. Tipa-los como string
    // passaria a RECUSAR requisicao que hoje grava a linha com `null` na coluna.
    for (const corpo of [
      { email: "a@b.c", success: true, user_agent: { a: 1 } },
      { email: "a@b.c", success: true, failure_reason: 123 },
      { email: "a@b.c", success: true, user_agent: null, failure_reason: null },
      { email: "a@b.c", success: true, user_agent: "", failure_reason: "   " },
    ]) {
      assertEquals(
        v1.safeParse(corpo).success,
        true,
        `deveria aceitar: ${JSON.stringify(corpo)}`,
      );
    }
  },
);

Deno.test("campo extra nao derruba a requisicao", () => {
  // `.passthrough()`, nao `.strict()`: o handler le chave por chave.
  // `ip_address` e o caso vivo — o cliente ainda manda e o valor gravado vem do
  // header desde `index.ts:103`.
  assertEquals(
    v1.safeParse({
      email: "a@b.c",
      success: false,
      ip_address: "203.0.113.9",
      __fuzz__: true,
    }).success,
    true,
  );
});
