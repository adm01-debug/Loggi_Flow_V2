/**
 * O 422 novo e, sobretudo, os corpos que NAO podem virar 422.
 *
 * O registro de `_shared/harnessContrato/contratoDeEntrada.ts` gera os casos
 * negativos (campo ausente, tipo trocado), mas nao o inverso: os corpos que o
 * handler ACEITAVA antes do schema ser ligado e que a correcao devolveu ao 200.
 * Sao eles que ficam aqui, medidos no handler inteiro — auth, schema, log de
 * contrato e resposta — com a rede cortada.
 */
import "../_shared/harnessContrato/envDeTeste.ts";
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";
import { invoke } from "../_shared/harnessContrato/invoke.ts";

// `requireUser` aceita o token igual ao SUPABASE_SERVICE_ROLE_KEY por comparacao
// direta (`_shared/auth.ts:38-42`), sem rede — e o valor de `envDeTeste.ts`.
const CABECALHOS = {
  "content-type": "application/json",
  authorization: "Bearer service-de-teste",
};

async function chamar(body: unknown) {
  const fetchOriginal = globalThis.fetch;
  // 400 pronto em vez de rejeitar: o postgrest-js retenta erro de transporte com
  // backoff e o log de contrato segurava o teste por segundos (mesmo motivo de
  // `_shared/harnessContrato/chamada.ts`).
  globalThis.fetch = () =>
    Promise.resolve(
      new Response('{"message":"rede desligada no teste"}', { status: 400 }),
    );
  try {
    return await invoke(handler, { body, headers: CABECALHOS });
  } finally {
    globalThis.fetch = fetchOriginal;
  }
}

Deno.test("normalize-freight-response: corpo minimo responde 200", async () => {
  const r = await chamar({ text: "frete R$ 120,00 em 3 dias" });
  assertEquals(r.status, 200);
  assertEquals((r.json as { success: boolean }).success, true);
});

Deno.test(
  "normalize-freight-response: cotacao_id nao muda o status",
  async () => {
    // Medido antes do schema: os quatro devolviam 200 e so pulavam o update da
    // cotacao (`index.ts:170` so entra com id truthy).
    for (const cotacao_id of ["", 123, false, "c".repeat(65)]) {
      const r = await chamar({ text: "frete R$ 10", cotacao_id });
      assertEquals(r.status, 200, `cotacao_id ${JSON.stringify(cotacao_id)}`);
    }
  },
);

Deno.test(
  "normalize-freight-response: text no teto com espaco nas pontas passa",
  async () => {
    const r = await chamar({ text: " " + "a".repeat(20000) + " " });
    assertEquals(r.status, 200);
  },
);

Deno.test(
  "normalize-freight-response: text invalido e 422 apontando o campo",
  async () => {
    for (const body of [{}, { text: 123 }, { text: "   " }]) {
      const r = await chamar(body);
      assertEquals(r.status, 422, JSON.stringify(body));
      const envelope = r.json as {
        code: string;
        fields: Array<{ path: string }>;
      };
      assertEquals(envelope.code, "VALIDATION_FAILED");
      assertEquals(
        envelope.fields.map((f) => f.path),
        ["text"],
      );
    }
  },
);

Deno.test(
  "normalize-freight-response: sem Authorization continua 401",
  async () => {
    const r = await invoke(handler, {
      body: {},
      headers: { "content-type": "application/json" },
    });
    assertEquals(r.status, 401);
  },
);
