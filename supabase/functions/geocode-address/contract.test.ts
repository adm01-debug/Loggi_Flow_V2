/**
 * Etapa 070: o endereço ia cru para o Nominatim, que pede no máximo uma
 * consulta por segundo. Texto gigante ou objeto consumia a cota de todos.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validarEndereco } from "./index.ts";

Deno.test("endereço normal passa e é trimado", () => {
  const r = validarEndereco({ address: "  Av. Paulista, 1000 - São Paulo  " });
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.address, "Av. Paulista, 1000 - São Paulo");
});

Deno.test("endereço acima de 300 é recusado", () => {
  const r = validarEndereco({ address: "Rua " + "x".repeat(300) });
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.codigo, "invalid_length");
});

Deno.test("vazio ou só espaço é recusado", () => {
  for (const address of ["", "   "]) {
    assertEquals(validarEndereco({ address }).ok, false, JSON.stringify(address));
  }
});

Deno.test("address que não é texto é recusado", () => {
  for (const address of [123, null, {}, ["a"]]) {
    assertEquals(validarEndereco({ address }).ok, false, String(address));
  }
});

Deno.test("texto sem letra nem número é recusado", () => {
  assertEquals(validarEndereco({ address: "!!!" }).ok, false);
});

Deno.test("corpo que não é objeto é recusado", () => {
  for (const corpo of [null, "texto", 42, []]) {
    assertEquals(validarEndereco(corpo).ok, false);
  }
});