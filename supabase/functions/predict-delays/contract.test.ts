/**
 * Etapa 062: o corpo do `predict-delays` nunca foi validado.
 *
 * `force` decidia se a previsao em cache seria descartada (e a chamada de IA
 * paga seria feita). Um `"true"` em texto era lido como `false` sem aviso, e
 * chave digitada errada era ignorada em silencio.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { interpretarCorpo } from "./index.ts";

Deno.test("corpo ausente ou nulo vale, sem forcar", () => {
  assertEquals(interpretarCorpo(null), { force: false, erroCorpo: null });
  assertEquals(interpretarCorpo(undefined), { force: false, erroCorpo: null });
});

Deno.test("objeto vazio vale, sem forcar", () => {
  assertEquals(interpretarCorpo({}), { force: false, erroCorpo: null });
});

Deno.test("force booleano e respeitado", () => {
  assertEquals(interpretarCorpo({ force: true }), { force: true, erroCorpo: null });
  assertEquals(interpretarCorpo({ force: false }), { force: false, erroCorpo: null });
});

Deno.test("force em texto e recusado em vez de virar false calado", () => {
  const r = interpretarCorpo({ force: "true" });
  assertEquals(r.force, false);
  assertEquals(r.erroCorpo !== null, true);
});

Deno.test("campo desconhecido e recusado", () => {
  const r = interpretarCorpo({ força: true });
  assertEquals(r.erroCorpo !== null, true);
});

Deno.test("corpo que nao e objeto e recusado", () => {
  assertEquals(interpretarCorpo([1, 2]).erroCorpo !== null, true);
  assertEquals(interpretarCorpo("texto").erroCorpo !== null, true);
  assertEquals(interpretarCorpo(42).erroCorpo !== null, true);
});