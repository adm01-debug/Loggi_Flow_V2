/**
 * Contrato v1 do `freight-webhook-dispatch`.
 *
 * Cada caso aqui foi medido contra o handler com a rede cortada antes de virar
 * teste: o que o handler ACEITAVA antes de o schema ser ligado continua
 * passando, e o que ele ja recusava continua recusado.
 */
import {
  assertEquals,
  AssertionError,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import { v1 } from "./contract.ts";

function ok(corpo: unknown) {
  const r = v1.safeParse(corpo);
  if (!r.success) {
    throw new AssertionError(
      `deveria passar: ${JSON.stringify(r.error.issues)}`,
    );
  }
}

function falha(corpo: unknown, caminho: string) {
  const r = v1.safeParse(corpo);
  assertEquals(r.success, false, "deveria recusar");
  if (r.success) return;
  const caminhos = r.error.issues.map((i) => i.path.join("."));
  assertEquals(
    caminhos.includes(caminho),
    true,
    `esperava erro em ${caminho}, veio ${caminhos.join("|") || "(vazio)"}`,
  );
}

Deno.test("corpo minimo (event_type + payload vazio) passa", () => {
  ok({ event_type: "entrega.criada", payload: {} });
});

Deno.test(
  "transportadora_id de qualquer tipo passa (handler troca por null)",
  () => {
    // Medido no HEAD com a rede cortada: numero, booleano e objeto passavam da
    // validacao e paravam em 500 FALHA_CONSULTA, ou seja, iam para os endpoints
    // globais. `index.ts:96-99` so mantem string nao-vazia.
    for (const valor of [12345, false, { id: "x" }, null, "", "a".repeat(65)]) {
      ok({
        event_type: "entrega.criada",
        payload: {},
        transportadora_id: valor,
      });
    }
    ok({ event_type: "entrega.criada", payload: {} });
  },
);

Deno.test(
  "event_type longo passa no schema: quem recusa e eventoAceito",
  () => {
    // Vocabulario e com `EVENTOS_ACEITOS` (400 EVENTO_DESCONHECIDO), nao com um
    // teto de tamanho aqui.
    ok({ event_type: "x".repeat(65), payload: {} });
  },
);

Deno.test("event_type ausente, vazio, so espaco ou nao-string recusa", () => {
  falha({ payload: {} }, "event_type");
  falha({ event_type: "", payload: {} }, "event_type");
  falha({ event_type: "   ", payload: {} }, "event_type");
  falha({ event_type: 12345, payload: {} }, "event_type");
  falha({ event_type: null, payload: {} }, "event_type");
});

Deno.test("payload ausente, nulo, nao-objeto ou array recusa", () => {
  falha({ event_type: "entrega.criada" }, "payload");
  falha({ event_type: "entrega.criada", payload: null }, "payload");
  falha({ event_type: "entrega.criada", payload: "nao-objeto" }, "payload");
  falha({ event_type: "entrega.criada", payload: [] }, "payload");
});

Deno.test("chave extra passa (passthrough)", () => {
  ok({ event_type: "entrega.criada", payload: {}, origem: "tela" });
});
