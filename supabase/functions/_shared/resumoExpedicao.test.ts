import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  DIAS_PARA_CONSIDERAR_PARADA,
  diaBrasilia,
  mensagemDoResumo,
  montarResumoExpedicao,
} from "./resumoExpedicao.ts";

// 2026-12-13 12:00 em Sao Paulo.
const AGORA = new Date("2026-12-13T15:00:00.000Z");

function entrega(
  id: string,
  status: string,
  previsao: string | null,
  extras: Record<string, unknown> = {},
) {
  return { id, status, previsao_entrega: previsao, ...extras };
}

Deno.test("diaBrasilia nao pula o dia no fim da noite", () => {
  // 00:30 em Sao Paulo ainda e o dia 13, e 03:30 UTC do dia 14 ja e o dia 14.
  assertEquals(diaBrasilia(new Date("2026-12-13T03:30:00.000Z")), "2026-12-13");
  assertEquals(diaBrasilia(new Date("2026-12-14T03:30:00.000Z")), "2026-12-14");
});

Deno.test("classifica hoje, atrasada, parada e excecao sem duplicar categoria", () => {
  const r = montarResumoExpedicao(
    [
      entrega("hoje", "em_transito", "2026-12-13T18:00:00.000Z", {
        cliente: { nome_fantasia: "Cliente Hoje" },
      }),
      entrega("atrasada", "em_transito", "2026-12-10T18:00:00.000Z"),
      entrega("ocorrencia", "ocorrencia", "2026-12-13T18:00:00.000Z"),
      entrega("entregue", "entregue", "2026-12-13T18:00:00.000Z"),
    ],
    [{ id: "c1", status: "solicitada", data_prevista_coleta: "2026-12-13T10:00:00.000Z" }],
    AGORA,
    {
      // Sem entrada para "hoje": entrega sem evento nenhum conta parada.
      atrasada: "2026-12-12T11:00:00.000Z",
      ocorrencia: "2026-12-13T11:00:00.000Z",
    },
  );

  assertEquals(r.dia, "2026-12-13");
  // Nenhuma parada: a previsao de hoje serve de referencia recente para a
  // entrega sem evento (ela ainda nao era esperada antes de hoje).
  assertEquals(r.resumo, { hoje: 2, atrasadas: 1, paradas: 0, excecoes: 1, coletasDoDia: 1 });
  assertEquals(r.atrasadas.map((e) => e.id), ["atrasada"]);
  assertEquals(r.excecoes.map((e) => e.id), ["ocorrencia"]);
});

Deno.test("entrega terminal nao entra em nenhuma lista", () => {
  const r = montarResumoExpedicao(
    [
      entrega("a", "entregue", "2026-12-01T18:00:00.000Z"),
      entrega("b", "cancelado", null),
      entrega("c", "finalizado", "2026-12-01T18:00:00.000Z"),
    ],
    [],
    AGORA,
  );
  assertEquals(r.resumo, { hoje: 0, atrasadas: 0, paradas: 0, excecoes: 0, coletasDoDia: 0 });
});

Deno.test("evento recente tira a entrega de parada; evento velho nao", () => {
  const r = montarResumoExpedicao(
    [entrega("recente", "em_transito", null), entrega("velha", "em_transito", null)],
    [],
    AGORA,
    {
      recente: "2026-12-13T13:00:00.000Z",
      velha: `2026-12-${String(13 - DIAS_PARA_CONSIDERAR_PARADA).padStart(2, "0")}T10:00:00.000Z`,
    },
  );
  assertEquals(r.paradas.map((e) => e.id), ["velha"]);
});

Deno.test("coleta cancelada sai do resumo do dia", () => {
  const r = montarResumoExpedicao(
    [],
    [
      { id: "ok", status: "solicitada", data_prevista_coleta: "2026-12-13T10:00:00.000Z" },
      { id: "cancelada", status: "cancelada", data_prevista_coleta: "2026-12-13T10:00:00.000Z" },
    ],
    AGORA,
  );
  assertEquals(r.coletasDoDia.map((c) => c.id), ["ok"]);
});

Deno.test("dia vazio nao gera mensagem", () => {
  const r = montarResumoExpedicao([], [], AGORA);
  assertEquals(mensagemDoResumo(r), null);
});

Deno.test("mensagem traz os numeros e corta a lista longa", () => {
  const entregas = Array.from({ length: 12 }, (_, i) =>
    entrega(`e${i}`, "em_transito", "2026-12-10T18:00:00.000Z", {
      numero_entrega: `NF-${i}`,
    }),
  );
  const r = montarResumoExpedicao(entregas, [], AGORA);
  const texto = mensagemDoResumo(r) ?? "";
  assertEquals(texto.includes("Atrasadas: 12"), true);
  assertEquals(texto.includes("- ... e mais 2"), true);
  assertEquals(texto.includes("Hoje"), false);
});
