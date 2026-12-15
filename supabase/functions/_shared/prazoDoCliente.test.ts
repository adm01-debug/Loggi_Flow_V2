import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";

import {
  deveEscalarPrazo,
  gatilhoDoPrazo,
  mensagemDePrazoAoCliente,
  mensagemDePrazoAoInterno,
  situacaoDoPrazoCliente,
  type EnvioParaPrazo,
} from "./prazoDoCliente.ts";

// Quinta-feira, 17/12/2026, 12h UTC (09h em Brasilia).
const AGORA = "2026-12-17T12:00:00Z";

function envio(extra: Partial<EnvioParaPrazo> = {}): EnvioParaPrazo {
  return { statusNormalizado: "em_transito", ultimoEventoEm: "2026-12-17T09:00:00Z", ...extra };
}

const DADOS = {
  numeroEntrega: "ENT-900",
  previsaoEntrega: "2026-12-15T00:00:00Z",
  transportadora: "Rodonaves",
  codigoRastreamento: "RTE-123",
};

Deno.test("frete encerrado nao cobra prazo", () => {
  assertEquals(situacaoDoPrazoCliente(envio({ statusNormalizado: "entregue" }), "2026-12-10T00:00:00Z", AGORA), null);
  assertEquals(situacaoDoPrazoCliente(envio({ statusNormalizado: "cancelado" }), "2026-12-10T00:00:00Z", AGORA), null);
  assertEquals(situacaoDoPrazoCliente(envio({ entregueEm: "2026-12-16T10:00:00Z" }), "2026-12-10T00:00:00Z", AGORA), null);
});

Deno.test("previsao vencida em dia util vira atrasado", () => {
  // Previsao terca 15/12, hoje quinta 17/12: quarta e quinta venceram.
  assertEquals(situacaoDoPrazoCliente(envio(), "2026-12-15T00:00:00Z", AGORA), "atrasado");
});

Deno.test("previsao de hoje ou amanha e em risco, nao atraso", () => {
  assertEquals(situacaoDoPrazoCliente(envio(), "2026-12-17T00:00:00Z", AGORA), "em_risco");
  assertEquals(situacaoDoPrazoCliente(envio(), "2026-12-18T00:00:00Z", AGORA), "em_risco");
});

Deno.test("frete parado ha 2 dias uteis e em risco mesmo com previsao futura", () => {
  assertEquals(
    situacaoDoPrazoCliente(envio({ ultimoEventoEm: "2026-12-14T09:00:00Z" }), "2026-12-22T00:00:00Z", AGORA),
    "em_risco",
  );
});

Deno.test("frete com evento recente e previsao futura fica normal", () => {
  assertEquals(situacaoDoPrazoCliente(envio(), "2026-12-22T00:00:00Z", AGORA), "normal");
});

Deno.test("aviso piora, nunca volta e nunca repete", () => {
  assertEquals(deveEscalarPrazo("normal", null), false);
  assertEquals(deveEscalarPrazo("em_risco", null), true);
  assertEquals(deveEscalarPrazo("normal", "em_risco"), false);
  assertEquals(deveEscalarPrazo("em_risco", "em_risco"), false);
  assertEquals(deveEscalarPrazo("atrasado", "em_risco"), true);
  assertEquals(deveEscalarPrazo("atrasado", "atrasado"), false);
});

Deno.test("cliente so e avisado de atraso; interno tambem de risco", () => {
  assertEquals(mensagemDePrazoAoCliente("em_risco", DADOS), null);
  const aoCliente = mensagemDePrazoAoCliente("atrasado", DADOS);
  assert(aoCliente !== null);
  assertStringIncludes(aoCliente, "ENT-900");
  assertStringIncludes(aoCliente, "Rodonaves");
  assertStringIncludes(aoCliente, "RTE-123");
  assertStringIncludes(mensagemDePrazoAoInterno("em_risco", DADOS), "Entrega em risco");
  assertStringIncludes(mensagemDePrazoAoInterno("atrasado", DADOS), "Entrega atrasada");
});

Deno.test("gatilho separa os estados na trilha", () => {
  assertEquals(gatilhoDoPrazo("em_risco"), "prazo-em-risco");
  assertEquals(gatilhoDoPrazo("atrasado"), "prazo-atrasado");
});
