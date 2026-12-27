// Guarda de corpo inesperado: esta funcao nao le o body (o cron manda `{}` e os
// parametros vem do banco), entao qualquer chave mandada era ignorada em
// silencio. Aqui so o contrato de corpo e testado; o resto do comportamento da
// funcao nao entra.
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { handler } from "./index.ts";

const url = "https://localhost/functions/v1/sync-risk-zones";
const SEGREDO = "segredo-interno-de-teste";

function posta(body?: string, comSegredo = false) {
  return new Request(url, {
    method: "POST",
    headers: comSegredo ? { "x-internal-secret": SEGREDO } : {},
    body,
  });
}

Deno.test("sync-risk-zones: corpo ausente nao vira 422", async () => {
  const res = await handler(posta());
  assertNotEquals(res.status, 422);
  await res.text();
});

Deno.test(
  "sync-risk-zones: corpo {} nao vira 422 (e o que o cron manda)",
  async () => {
    const res = await handler(posta("{}"));
    assertNotEquals(res.status, 422);
    await res.text();
  },
);

Deno.test(
  "sync-risk-zones: corpo com chave vira 422 no envelope unico",
  async () => {
    Deno.env.set("INTERNAL_FN_SECRET", SEGREDO);
    try {
      const res = await handler(posta(JSON.stringify({ algo: 1 }), true));
      assertEquals(res.status, 422);
      const corpo = await res.json();
      assertEquals(corpo.code, "VALIDATION_FAILED");
      assertEquals(corpo.fields[0].path, "body");
      assert(String(corpo.message).includes("algo"));
    } finally {
      Deno.env.delete("INTERNAL_FN_SECRET");
    }
  },
);
