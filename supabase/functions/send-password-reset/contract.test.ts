/**
 * Etapa 066: o link do e-mail de reset saía do `Origin` que o cliente mandou.
 *
 * Um admin com token válido — ou qualquer função que rode com a chave dele —
 * mandava `Origin: https://site-do-atacante` e o e-mail legítimo entregava o
 * token de recuperação ao atacante. Agora origem fora da allowlist cai em
 * produção.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { origemDeReset } from "./index.ts";

const LIBERADAS = ["https://loggi.gift.app.br", "http://localhost:5173"];

Deno.test("sem header de origem vale produção", () => {
  assertEquals(origemDeReset(null, LIBERADAS), "https://loggi.gift.app.br");
});

Deno.test("origem da allowlist é usada", () => {
  assertEquals(
    origemDeReset("https://loggi.gift.app.br", LIBERADAS),
    "https://loggi.gift.app.br",
  );
  assertEquals(
    origemDeReset("http://localhost:5173", LIBERADAS),
    "http://localhost:5173",
  );
});

Deno.test("origem fora da allowlist é trocada por produção", () => {
  assertEquals(
    origemDeReset("https://site-do-atacante.example", LIBERADAS),
    "https://loggi.gift.app.br",
  );
});

Deno.test("truque de sufixo não passa", () => {
  for (const origem of [
    "https://loggi.gift.app.br.atacante.example",
    "https://loggi.gift.app.br@atacante.example",
    "http://loggi.gift.app.br",
  ]) {
    assertEquals(
      origemDeReset(origem, LIBERADAS),
      "https://loggi.gift.app.br",
      origem,
    );
  }
});

Deno.test("barra final da origem não impede o casamento", () => {
  assertEquals(
    origemDeReset("https://loggi.gift.app.br/", LIBERADAS),
    "https://loggi.gift.app.br",
  );
});

Deno.test("curinga da lista nunca vira destino de e-mail", () => {
  assertEquals(
    origemDeReset("https://qualquer.example", ["*"]),
    "https://loggi.gift.app.br",
  );
});

Deno.test("lista vazia cai em produção", () => {
  assertEquals(
    origemDeReset("http://localhost:5173", []),
    "https://loggi.gift.app.br",
  );
});

/**
 * Etapa dos contratos: o schema de `./contract.ts` agora recusa no lugar do
 * antigo `if (!requestId)`. Estes casos medem que o CONJUNTO recusado nao
 * mudou — so o envelope (400 proprio -> 422 `VALIDATION_FAILED`).
 */
import { assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 as contratoDeEntrada } from "./contract.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

Deno.test("menor corpo valido passa pelo schema", () => {
  const r = contratoDeEntrada.safeParse({ requestId: UUID });
  assert(r.success);
  assertEquals((r.data as { requestId: string }).requestId, UUID);
});

Deno.test("o que o `if (!requestId)` recusava continua recusado", () => {
  for (const corpo of [{}, { requestId: null }, { requestId: "" }]) {
    const r = contratoDeEntrada.safeParse(corpo);
    assert(!r.success, JSON.stringify(corpo));
    assertEquals(r.error.issues.length, 1, JSON.stringify(corpo));
    assertEquals(r.error.issues[0].path.join("."), "requestId");
  }
});

Deno.test("tipo trocado sai com um erro so, no path do campo", () => {
  const r = contratoDeEntrada.safeParse({ requestId: 12345 });
  assert(!r.success);
  assertEquals(r.error.issues.length, 1);
  assertEquals(r.error.issues[0].path.join("."), "requestId");
});

Deno.test("array de um elemento continua aceito e chega como texto", () => {
  // `.eq("id", ["<uuid>"])` virava `id=eq.<uuid>` no postgrest-js
  // (`PostgrestFilterBuilder.ts:196`), entao esse corpo JA achava a linha.
  const r = contratoDeEntrada.safeParse({ requestId: [UUID] });
  assert(r.success);
  assertEquals((r.data as { requestId: string }).requestId, UUID);
});

Deno.test("espaco em volta nao e aparado: a consulta sai como antes", () => {
  const r = contratoDeEntrada.safeParse({ requestId: `  ${UUID}  ` });
  assert(r.success);
  assertEquals((r.data as { requestId: string }).requestId, `  ${UUID}  `);
});

Deno.test("campo extra passa: o handler le so requestId", () => {
  const r = contratoDeEntrada.safeParse({ requestId: UUID, extra: "x" });
  assert(r.success);
});

Deno.test("sem teto de tamanho, porque o handler nao tinha", () => {
  const r = contratoDeEntrada.safeParse({ requestId: "a".repeat(5_000) });
  assert(r.success);
});
