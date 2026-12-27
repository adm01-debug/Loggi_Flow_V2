/**
 * Etapa 068+: prova da ligacao do schema `v1` ao handler do `secure-store`.
 *
 * O que o handler recusava antes da ligacao eram dois `if` em `index.ts`:
 * `action` fora de `ACOES` (comparada CRUA, sem aparar) e `value` que nao fosse
 * texto de 1 a 8192 caracteres (medidos tambem no texto CRU). Os casos abaixo
 * medem as DUAS metades: o que era recusado continua recusado, com um unico
 * `fields[].path` por campo, e o que era ACEITO — `"   "`, valor de 8192 com
 * espaco, chave extra — continua aceito.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ACOES, MAX_VALUE, v1 } from "./contract.ts";

/** Caminhos citados em `fields[].path` quando o schema recusa. */
function caminhos(corpo: unknown): string[] {
  const r = v1.safeParse(corpo);
  if (r.success) return [];
  return r.error.issues.map((i) => i.path.join(".") || "(raiz)");
}

Deno.test("o teto de value vive so no contrato", () => {
  // O `8192` saiu de `index.ts` junto com o `if`: um numero, um arquivo.
  assertEquals(MAX_VALUE, 8192);
  assertEquals([...ACOES], ["encrypt", "decrypt"]);
});

Deno.test("menor corpo valido de cada acao passa", () => {
  for (const action of ACOES) {
    const r = v1.safeParse({ action, value: "pii" });
    assertEquals(r.success, true, action);
    if (r.success) {
      assertEquals(r.data.action, action);
      assertEquals(r.data.value, "pii");
    }
  }
});

// --- o que ja era recusado continua recusado -------------------------------

Deno.test(
  "action ausente, de tipo trocado, vazia ou null: so o path action",
  () => {
    for (const corpo of [
      { value: "pii" },
      { action: 12345, value: "pii" },
      { action: "", value: "pii" },
      { action: null, value: "pii" },
      { action: ["encrypt"], value: "pii" },
    ]) {
      assertEquals(caminhos(corpo), ["action"], JSON.stringify(corpo));
    }
  },
);

Deno.test("action com espaco em volta continua RECUSADA", () => {
  // Medido no handler antes da ligacao: `ACOES.includes(action)` sobre o valor
  // CRU. Aparar aqui ACEITARIA um corpo que hoje e recusado — o contrato so
  // pode mudar o formato da recusa, nunca o conjunto.
  for (const action of [" encrypt", "encrypt ", " decrypt ", "ENCRYPT"]) {
    assertEquals(caminhos({ action, value: "pii" }), ["action"], action);
  }
});

Deno.test(
  "value ausente, de tipo trocado, vazio ou null: so o path value",
  () => {
    for (const corpo of [
      { action: "encrypt" },
      { action: "encrypt", value: 12345 },
      { action: "encrypt", value: "" },
      { action: "encrypt", value: null },
      { action: "encrypt", value: { texto: "pii" } },
    ]) {
      assertEquals(caminhos(corpo), ["value"], JSON.stringify(corpo));
    }
  },
);

Deno.test("value acima do teto e recusado, com um erro so", () => {
  assertEquals(
    caminhos({ action: "encrypt", value: "x".repeat(MAX_VALUE + 1) }),
    ["value"],
  );
});

Deno.test("corpo que nao e objeto e recusado", () => {
  // Medido: o path passa a ser `(raiz)` onde o handler citava `action` (ele
  // fazia `body ?? {}` e desestruturava). So o formato mudou: os mesmos corpos
  // continuam recusados, com o mesmo status.
  for (const corpo of [null, "abc", 42, [1, 2]]) {
    assertEquals(caminhos(corpo), ["(raiz)"], JSON.stringify(corpo));
  }
});

Deno.test(
  "corpo vazio aponta os dois campos, nunca o mesmo path duas vezes",
  () => {
    // Medido: `{}` (e tambem JSON quebrado, que `index.ts` transforma em `{}`)
    // devolve DOIS objetos, `action` e `value`, onde antes vinha so `action`.
    // Paths distintos: o front mapeia cada um para o seu input.
    const paths = caminhos({});
    assertEquals(paths, ["action", "value"]);
    assertEquals(new Set(paths).size, paths.length);
  },
);

// --- o que ja era aceito continua aceito -----------------------------------

Deno.test("value so com espacos continua aceito", () => {
  // `value.length === 0` era a unica checagem de vazio: `"   "` era cifrado.
  // Por isso o schema nao tem `.trim()` nem `.min(1)` sobre texto aparado.
  assertEquals(v1.safeParse({ action: "encrypt", value: "   " }).success, true);
});

Deno.test(
  "teto medido no texto CRU: 8192 com espaco no fim continua aceito",
  () => {
    assertEquals(
      v1.safeParse({
        action: "encrypt",
        value: "x".repeat(MAX_VALUE - 1) + " ",
      }).success,
      true,
    );
    assertEquals(
      v1.safeParse({ action: "decrypt", value: " ".repeat(MAX_VALUE) }).success,
      true,
    );
  },
);

Deno.test("quebra de linha e unicode no value continuam aceitos", () => {
  // Nenhum formato era exigido: o valor e PII arbitraria que vai cifrada.
  for (const value of ["linha\nquebrada", "Jo\u00e3o da Silva", '{"json":1}']) {
    assertEquals(
      v1.safeParse({ action: "encrypt", value }).success,
      true,
      JSON.stringify(value),
    );
  }
});

Deno.test("campo extra nao derruba a requisicao", () => {
  // `.passthrough()`: o handler le so `action` e `value`; chave extra nunca
  // derrubou a requisicao e nao pode passar a derrubar.
  const r = v1.safeParse({
    action: "encrypt",
    value: "pii",
    campo_que_nao_existe: "valor",
  });
  assertEquals(r.success, true);
});
