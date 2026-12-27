/**
 * Contrato v1 do `normalize-freight-response` — o schema ligado ao handler.
 *
 * Os testes antigos exercitavam `requireString`/regex soltos, que `index.ts`
 * nao importa mais desde que a recusa passou a ser do zod: cobriam codigo que
 * nao decide mais nada. Aqui a medida e o proprio `v1`, incluindo os corpos que
 * o handler ACEITAVA antes do schema e que precisam continuar aceitos.
 */
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { v1 } from "./contract.ts";

const UUID = "3f1c9b7e-2a4d-4c8e-9f10-5b6d7e8a9c01";

function ok(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new Error("deveria passar, veio: " + JSON.stringify(r.error.issues));
  }
  return r.data;
}

function falhou(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  if (r.success) throw new Error("esperava falha em " + caminho);
  const caminhos = r.error.issues.map((i) => i.path.join(".") || "(raiz)");
  assert(
    caminhos.includes(caminho),
    "caminho esperado " + caminho + ", veio " + JSON.stringify(caminhos),
  );
}

Deno.test("v1: aceita o minimo que o handler consome", () => {
  const d = ok({ text: "frete R$ 120,00 em 3 dias" });
  assertEquals(d.text, "frete R$ 120,00 em 3 dias");
});

Deno.test("v1: text ausente ou nao textual recusado em text", () => {
  falhou({}, "text");
  falhou({ text: 123 }, "text");
});

Deno.test("v1: text so com espaco recusado (paridade com val.trim())", () => {
  falhou({ text: "   " }, "text");
});

Deno.test("v1: teto de 20000 mede o texto aparado", () => {
  // Caso medido como aceito antes do schema: 20000 caracteres uteis cercados
  // de espaco. O `requireString` contava o aparado, entao passava.
  assertEquals(ok({ text: " " + "a".repeat(20000) + " " }).text.length, 20000);
  falhou({ text: "a".repeat(20001) }, "text");
});

Deno.test("v1: transportadora_id uuid, ausente ou null", () => {
  assertEquals(
    ok({ text: "x", transportadora_id: UUID }).transportadora_id,
    UUID,
  );
  assertEquals(
    ok({ text: "x", transportadora_id: null }).transportadora_id,
    null,
  );
  falhou({ text: "x", transportadora_id: "x".repeat(36) }, "transportadora_id");
});

Deno.test("v1: cotacao_id nao e validado — continua aceito como antes", () => {
  // Os quatro corpos medidos nos handlers: todos devolviam 200 e so pulavam o
  // update da cotacao. Nenhum pode virar 422.
  for (const cotacao_id of ["", 123, false, "c".repeat(65)]) {
    ok({ text: "frete R$ 10", cotacao_id });
  }
});

Deno.test("v1: chave extra nao derruba a requisicao (passthrough)", () => {
  const d = ok({ text: "frete R$ 10", origem: "whatsapp", extra: { a: 1 } });
  assertEquals((d as Record<string, unknown>).origem, "whatsapp");
});
