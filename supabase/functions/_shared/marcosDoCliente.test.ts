import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  linkDoMarco,
  marcoDaFase,
  marcoNaoAvisado,
  mensagemDoMarco,
} from "./marcosDoCliente.ts";

Deno.test("marco: fase canonica vira marco do cliente", () => {
  assertEquals(marcoDaFase("coletado"), "coletado");
  assertEquals(marcoDaFase(" TRANSFERENCIA "), "chegou_cidade");
  assertEquals(marcoDaFase("no_destino"), "chegou_cidade");
  assertEquals(marcoDaFase("em_rota"), "saiu_entrega");
  assertEquals(marcoDaFase("entregue"), "entregue");
});

Deno.test("marco: fase sem aviso proprio nao gera marco", () => {
  assertEquals(marcoDaFase("ocorrencia"), null);
  assertEquals(marcoDaFase("cancelado"), null);
  assertEquals(marcoDaFase("cotado"), null);
  assertEquals(marcoDaFase(null), null);
  assertEquals(marcoDaFase(undefined), null);
});

Deno.test("marco: mesma fase repetida nao avisa de novo", () => {
  assertEquals(marcoNaoAvisado("coletado", "coletado", []), null);
  assertEquals(marcoNaoAvisado("coletado", "em_rota", []), "saiu_entrega");
});

Deno.test("marco: marco ja avisado nao repete", () => {
  assertEquals(marcoNaoAvisado("coletado", "em_rota", ["saiu_entrega"]), null);
  assertEquals(
    marcoNaoAvisado("coletado", "entregue", ["chegou_cidade"]),
    "entregue",
  );
});

Deno.test("marco: evento fora de ordem nao volta atras", () => {
  // Chegou a "entregue" e depois reaparece "em_rota": nao avisa de novo.
  assertEquals(marcoNaoAvisado("entregue", "em_rota", []), null);
});

Deno.test("link: transportadora vence, app e fallback, sem base nao inventa", () => {
  assertEquals(
    linkDoMarco({
      numero_entrega: "PED-1",
      fase: "coletado",
      link_rastreamento: "https://rte.com.br/r/1",
      app_url: "https://app.exemplo.com",
    }),
    "https://rte.com.br/r/1",
  );
  assertEquals(
    linkDoMarco({
      numero_entrega: "PED-1",
      fase: "coletado",
      codigo_rastreamento: "ABC 123",
      app_url: "https://app.exemplo.com/",
    }),
    "https://app.exemplo.com/rastrear?code=ABC%20123",
  );
  assertEquals(linkDoMarco({ numero_entrega: "PED-1", fase: "coletado" }), null);
});

Deno.test("mensagem: entregue nao promete previsao, sem link some o paragrafo", () => {
  const entregue = mensagemDoMarco("entregue", {
    numero_entrega: "PED-9",
    fase: "entregue",
  });
  assertEquals(entregue.template, "entregue");
  assertEquals(entregue.message.includes("Previsão"), false);
  assertEquals(entregue.message.includes("Acompanhe"), false);
  assertEquals(entregue.message.includes("PED-9"), true);

  const rota = mensagemDoMarco("saiu_entrega", {
    numero_entrega: "PED-9",
    fase: "em_rota",
    previsao_entrega: "2026-12-15T12:00:00-03:00",
    app_url: "https://app.exemplo.com",
  });
  assertEquals(rota.message.includes("15/12"), true);
  assertEquals(rota.message.includes("/rastrear?code=PED-9"), true);
});
