/**
 * Etapa 070: o endereço ia cru para o Nominatim, que pede no máximo uma
 * consulta por segundo. Texto gigante ou objeto consumia a cota de todos.
 *
 * Quem recusa agora e o schema `v1` ligado ao handler — os casos sao os mesmos
 * que o antigo `validarEndereco` media, mais a conta de erros por campo: um so,
 * porque o front monta a mensagem do formulario por `fields[].path`.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { MAX_ADDRESS, v1 } from "./contract.ts";

Deno.test("endereço normal passa e é trimado", () => {
  const r = v1.safeParse({ address: "  Av. Paulista, 1000 - São Paulo  " });
  assertEquals(r.success, true);
  if (r.success) assertEquals(r.data.address, "Av. Paulista, 1000 - São Paulo");
});

Deno.test("endereço de 300 com espaço sobrando continua aceito", () => {
  // O teto mede o texto APARADO, como `validarEndereco` media.
  const r = v1.safeParse({ address: `  ${"x".repeat(MAX_ADDRESS)}  ` });
  assertEquals(r.success, true);
});

Deno.test("endereço acima de 300 é recusado", () => {
  const r = v1.safeParse({ address: "Rua " + "x".repeat(MAX_ADDRESS) });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].code, "too_big");
});

Deno.test("vazio ou só espaço é recusado, com um erro só", () => {
  for (const address of ["", "   "]) {
    const r = v1.safeParse({ address });
    assertEquals(r.success, false, JSON.stringify(address));
    if (!r.success) {
      assertEquals(r.error.issues.length, 1, JSON.stringify(address));
    }
  }
});

Deno.test("address que não é texto é recusado", () => {
  for (const address of [123, null, {}, ["a"]]) {
    assertEquals(v1.safeParse({ address }).success, false, String(address));
  }
});

Deno.test("texto sem letra nem número é recusado", () => {
  assertEquals(v1.safeParse({ address: "!!!" }).success, false);
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(v1.safeParse(corpo).success, false, String(corpo));
  }
});

Deno.test("campo extra não derruba a requisição", () => {
  // `.passthrough()`: o handler le so `address`.
  assertEquals(
    v1.safeParse({ address: "Av. Paulista, 1000", __fuzz__: true }).success,
    true,
  );
});
