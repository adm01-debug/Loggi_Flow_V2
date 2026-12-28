/**
 * Contrato de entrada do `predict-delays`.
 *
 * `force` decide se a previsao em cache e descartada (e a chamada de IA paga e
 * feita). Antes da etapa 062 um `"true"` em texto era lido como `false` sem
 * aviso e chave digitada errada era ignorada em silencio; a recusa saia num 422
 * proprio desta funcao (`interpretarCorpo`), e desde esta onda sai do schema
 * Zod de `contract.ts`, no envelope unico.
 *
 * O que estes casos medem e que o CONJUNTO recusado continua o mesmo de
 * `interpretarCorpo`: corpo ausente/`{}`/`force` booleano passam; nao-objeto,
 * `force` de outro tipo (`null` incluso) e chave desconhecida sao recusados.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

function recusa(valor: unknown): { path: string; code: string }[] | null {
  const r = v1.safeParse(valor);
  if (r.success) return null;
  return r.error.issues.map((i) => ({
    path: i.path.join(".") || "(raiz)",
    code: i.code,
  }));
}

Deno.test("corpo ausente ou nulo vale, sem forcar", () => {
  // `req.json().catch(() => null)` entrega `null` para corpo vazio ou JSON
  // quebrado — era aceito e segue aceito.
  assertEquals(v1.parse(null), {});
  assertEquals(v1.parse(undefined), {});
});

Deno.test("objeto vazio vale, sem forcar", () => {
  assertEquals(v1.parse({}), {});
});

Deno.test("force booleano e respeitado", () => {
  assertEquals(v1.parse({ force: true }), { force: true });
  assertEquals(v1.parse({ force: false }), { force: false });
});

Deno.test("force em texto e recusado em vez de virar false calado", () => {
  assertEquals(recusa({ force: "true" }), [
    { path: "force", code: "invalid_type" },
  ]);
});

Deno.test("force nulo e recusado, como antes do schema", () => {
  // `typeof null !== "boolean"` ja recusava: por isso `.optional()` e nao
  // `.nullish()`.
  assertEquals(recusa({ force: null }), [
    { path: "force", code: "invalid_type" },
  ]);
});

Deno.test("campo desconhecido e recusado, citando o campo", () => {
  assertEquals(recusa({ força: true }), [
    { path: "força", code: "unrecognized_keys" },
  ]);
});

Deno.test("um erro por campo, mesmo com duas chaves desconhecidas", () => {
  // Sem o `return` do `superRefine` sairiam dois objetos em `fields[]` e a tela
  // pediria a correcao de dois campos para o mesmo engano.
  assertEquals(recusa({ forca: true, Force: true })?.length, 1);
});

Deno.test("corpo que nao e objeto e recusado", () => {
  for (const valor of [[1, 2], "texto", 42]) {
    assertEquals(recusa(valor), [{ path: "(raiz)", code: "invalid_type" }]);
  }
});
