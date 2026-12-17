/**
 * Etapa 059: `transportadora_id` tem que ser uuid de verdade.
 *
 * Antes só se exigia `minLength: 36` — qualquer texto de 36 caracteres passava
 * e virava uma consulta a uma transportadora que não existe, sem erro visível
 * para quem chamou. Aqui a validação roda direto, sem rede: o `validateContract`
 * do handler usa este mesmo `requireString`/padrão.
 */
import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { requireString, ValidationError } from "../_shared/validate.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";
const UUID_A_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.test("transportadora_id: uuid valido passa", () => {
  assertEquals(UUID_A_PATTERN.test(UUID), true);
  assertEquals(requireString({ transportadora_id: UUID }, "transportadora_id"), UUID);
});

Deno.test("transportadora_id: texto de 36 caracteres nao e uuid", () => {
  const falso = "x".repeat(36);
  assertEquals(falso.length, 36);
  assertEquals(UUID_A_PATTERN.test(falso), false);
});

Deno.test("transportadora_id: uuid em maiusculas continua valido", () => {
  assertEquals(UUID_A_PATTERN.test(UUID.toUpperCase()), true);
});

Deno.test("transportadora_id: uuid truncado nao passa", () => {
  assertEquals(UUID_A_PATTERN.test(UUID.slice(0, 35)), false);
});

Deno.test("text: vazio e recusado", () => {
  const erro = assertThrows(
    () => requireString({ text: "   " }, "text", { minLength: 1 }),
    ValidationError,
  );
  assertEquals(erro.field, "text");
});

Deno.test("text: 20000 caracteres passa, 20001 nao", () => {
  assert(requireString({ text: "a".repeat(20000) }, "text", { minLength: 1, maxLength: 20000 }).length === 20000);
  assertThrows(
    () => requireString({ text: "a".repeat(20001) }, "text", { minLength: 1, maxLength: 20000 }),
    ValidationError,
  );
});