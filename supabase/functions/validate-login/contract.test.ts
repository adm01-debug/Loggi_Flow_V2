/**
 * Trava o conjunto que o schema recusa, medido no handler antes de ele existir
 * (fetch stubado, caminho feliz = 200 `{allowed:true}`): a recusa era `!email` e
 * nada mais. Qualquer aperto futuro — `z.string()`, `.min(1)` depois do trim,
 * `.max(N)`, `.strict()` — quebra um destes testes, que e o ponto: recusar hoje
 * o que a funcao aceitava derruba login de quem ja chama assim.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

const aceito = (corpo: unknown) => v1.safeParse(corpo).success;

Deno.test("so e recusado o email falsy, e o erro cita o campo", () => {
  for (const valor of [undefined, null, "", 0, false]) {
    const corpo = valor === undefined ? {} : { email: valor };
    const r = v1.safeParse(corpo);
    assertEquals(r.success, false, `deveria recusar ${JSON.stringify(corpo)}`);
    if (!r.success) {
      // Um erro so por campo: o front monta a mensagem por `fields[].path`.
      assertEquals(r.error.issues.length, 1);
      assertEquals(r.error.issues[0].path.join("."), "email");
    }
  }
});

Deno.test("email truthy de qualquer tipo segue aceito (era 200)", () => {
  for (const valor of [
    "a@b.com",
    "   ", // handler nunca aparou: espaco e truthy
    12345,
    true,
    {},
    [],
    "a".repeat(600), // nunca houve teto de tamanho
  ] as unknown[]) {
    assertEquals(aceito({ email: valor }), true, `${JSON.stringify(valor)}`);
  }
});

Deno.test("user_agent de qualquer tipo e chave extra seguem aceitos", () => {
  assertEquals(aceito({ email: "a@b.com", user_agent: 7 }), true);
  assertEquals(aceito({ email: "a@b.com", user_agent: null }), true);
  assertEquals(aceito({ email: "a@b.com", user_agent: { x: 1 } }), true);
  // `ip_address` no corpo e ignorado pelo handler (o IP vem do header), mas
  // chegava sem derrubar a requisicao.
  assertEquals(aceito({ email: "a@b.com", ip_address: "8.8.8.8" }), true);
  assertEquals(aceito({ email: "a@b.com", campo_que_nao_existe: "v" }), true);
});

Deno.test("corpo que nao e objeto e recusado na raiz", () => {
  for (const corpo of [null, [], 123, "x"] as unknown[]) {
    const r = v1.safeParse(corpo);
    assertEquals(r.success, false);
    if (!r.success) assertEquals(r.error.issues[0].code, "invalid_type");
  }
});
