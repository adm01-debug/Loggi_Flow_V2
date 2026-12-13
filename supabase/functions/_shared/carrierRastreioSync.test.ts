import {
  assert,
  assertEquals,
  assertStringIncludes,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";

import {
  chaveDoEvento,
  conhecimentosDaResposta,
  consolidarResposta,
  decidirConsulta,
  eventosNovos,
  selecionarLote,
  situacaoDoPrazo,
  type EnvioParaSync,
} from "./carrierRastreioSync.ts";
import type {
  EventoBraspressNormalizado,
  TimelineBraspressNormalizada,
} from "./braspressTracking.ts";

const AGORA = "2026-12-15T12:00:00Z";

function envio(extra: Partial<EnvioParaSync> = {}): EnvioParaSync {
  return {
    id: "envio-1",
    numeroNf: "123456",
    documento: "12.345.678/0001-99",
    criadoEm: "2026-12-10T12:00:00Z",
    ...extra,
  };
}

function evento(
  descricao: string,
  isoUtc: string | null,
  fase: EventoBraspressNormalizado["fase"] = null,
): EventoBraspressNormalizado {
  return {
    descricao,
    fase,
    faseLabel: null,
    data: isoUtc === null
      ? null
      : { isoLocal: isoUtc, isoUtc, diaLocal: isoUtc.slice(0, 10) },
  };
}

function timeline(eventos: EventoBraspressNormalizado[]): TimelineBraspressNormalizada {
  return {
    eventos,
    temTimeline: eventos.length > 0,
    faseAtual: eventos.length > 0 ? eventos[eventos.length - 1].fase : null,
    statusAtual: null,
  } as unknown as TimelineBraspressNormalizada;
}

Deno.test("decidirConsulta consulta pela NF quando ha documento", () => {
  const decisao = decidirConsulta(envio(), AGORA);
  assertEquals(decisao.consultar, true);
  assertEquals(decisao.estrategia, "porNf");
  assertEquals(decisao.parametro, "123456");
  assertEquals(decisao.motivoParada, null);
});

Deno.test("decidirConsulta para sem CPF/CNPJ e explica", () => {
  const decisao = decidirConsulta(envio({ documento: null }), AGORA);
  assertEquals(decisao.consultar, false);
  assertEquals(decisao.motivoParada, "sem_documento");
  assertStringIncludes(decisao.motivo, "CPF/CNPJ");
});

Deno.test("decidirConsulta cai para o numero do pedido", () => {
  const decisao = decidirConsulta(envio({ numeroNf: null, numeroPedido: "PED-77" }), AGORA);
  assertEquals(decisao.estrategia, "porPedido");
  assertEquals(decisao.parametro, "PED-77");
});

Deno.test("decidirConsulta para em fase final", () => {
  assertEquals(
    decidirConsulta(envio({ statusNormalizado: "entregue" }), AGORA).motivoParada,
    "fase_final",
  );
});

Deno.test("decidirConsulta para envio cancelado", () => {
  const decisao = decidirConsulta(envio({ canceladoEm: "2026-12-11T10:00:00Z" }), AGORA);
  assertEquals(decisao.consultar, false);
  assertEquals(decisao.motivoParada, "fase_final");
});

Deno.test("decidirConsulta para 7 dias apos a entrega", () => {
  const decisao = decidirConsulta(
    envio({ entregueEm: "2026-12-01T10:00:00Z", statusNormalizado: "em_rota" }),
    AGORA,
  );
  assertEquals(decisao.motivoParada, "fase_final");
});

Deno.test("decidirConsulta para quando a janela de 90 dias venceu", () => {
  const decisao = decidirConsulta(envio({ criadoEm: "2026-08-01T10:00:00Z" }), AGORA);
  assertEquals(decisao.motivoParada, "janela_vencida");
});

Deno.test("decidirConsulta para sem identificador", () => {
  const decisao = decidirConsulta(envio({ numeroNf: null, numeroPedido: null }), AGORA);
  assertEquals(decisao.motivoParada, "sem_identificador");
});

Deno.test("selecionarLote respeita o limite e conta o que sobrou", () => {
  const lote = selecionarLote(
    [
      envio({ id: "a" }),
      envio({ id: "b" }),
      envio({ id: "c" }),
      envio({ id: "d", statusNormalizado: "entregue" }),
    ],
    AGORA,
    2,
  );
  assertEquals(lote.consultar.map((d) => d.envioId), ["a", "b"]);
  assertEquals(lote.restantes, 1);
  assertEquals(lote.parados.map((d) => d.envioId), ["d"]);
});

Deno.test("eventosNovos descarta o que ja esta gravado", () => {
  const primeiro = evento("Objeto coletado", "2026-12-11T10:00:00Z", "coletado");
  const segundo = evento("Em transferencia", "2026-12-12T10:00:00Z", "transferencia");
  const novos = eventosNovos("envio-1", [primeiro, segundo], new Set([chaveDoEvento("envio-1", primeiro)]));
  assertEquals(novos.length, 1);
  assertEquals(novos[0].descricao, "Em transferencia");
});

Deno.test("eventosNovos nao duplica evento repetido na resposta", () => {
  const igual = evento("Objeto coletado", "2026-12-11T10:00:00Z", "coletado");
  assertEquals(eventosNovos("envio-1", [igual, igual], new Set()).length, 1);
});

Deno.test("consolidarResposta grava a ultima fase e mantem na fila", () => {
  const atualizacao = consolidarResposta(
    envio(),
    timeline([evento("Em transferencia", "2026-12-12T10:00:00Z", "transferencia")]),
  );
  assertEquals(atualizacao.statusNormalizado, "transferencia");
  assertEquals(atualizacao.ultimoEventoEm, "2026-12-12T10:00:00Z");
  assertEquals(atualizacao.saiDaFila, false);
});

Deno.test("consolidarResposta tira da fila ao entregar", () => {
  const atualizacao = consolidarResposta(
    envio(),
    timeline([evento("Entregue ao destinatario", "2026-12-13T10:00:00Z", "entregue")]),
  );
  assertEquals(atualizacao.saiDaFila, true);
});

Deno.test("consolidarResposta nao regride a fase", () => {
  const atualizacao = consolidarResposta(
    envio({ statusNormalizado: "em_rota" }),
    timeline([evento("Objeto coletado", "2026-12-11T10:00:00Z", "coletado")]),
  );
  assertEquals(atualizacao.statusNormalizado, "em_rota");
});

Deno.test("consolidarResposta nao regride fase final", () => {
  const atualizacao = consolidarResposta(
    envio({ statusNormalizado: "entregue" }),
    timeline([evento("Em rota", "2026-12-12T10:00:00Z", "em_rota")]),
  );
  assertEquals(atualizacao.statusNormalizado, "entregue");
  assertEquals(atualizacao.saiDaFila, true);
});

Deno.test("consolidarResposta usa a faseAtual da timeline quando nao ha evento com fase", () => {
  const atualizacao = consolidarResposta(
    envio(),
    timeline([evento("Objeto em transferencia", "2026-12-12T10:00:00Z", "transferencia")]),
  );
  assertEquals(atualizacao.ultimoEventoDescricao, "Objeto em transferencia");
});

Deno.test("conhecimentosDaResposta agrupa por numero e junta NFs", () => {
  const lista = conhecimentosDaResposta({
    data: [
      { numero: "CTE-1", serie: "1", notaFiscal: "111" },
      { numero: "CTE-1", serie: "1", notasFiscais: [{ numero: "222" }] },
      { numero: "CTE-2", numeroNf: "111" },
    ],
  });
  assertEquals(lista.length, 2);
  const primeiro = lista.find((c) => c.numero === "CTE-1");
  assert(primeiro !== undefined);
  assertEquals(primeiro.nfs.slice().sort(), ["111", "222"]);
  assertEquals(primeiro.serie, "1");
});

Deno.test("conhecimentosDaResposta devolve vazio sem conhecimento", () => {
  assertEquals(conhecimentosDaResposta(null), []);
  assertEquals(conhecimentosDaResposta({ data: [] }), []);
  assertEquals(conhecimentosDaResposta({ mensagem: "erro" }), []);
});

Deno.test("situacaoDoPrazo final quando entregue", () => {
  assertEquals(situacaoDoPrazo(envio({ statusNormalizado: "entregue" }), AGORA), "final");
});

Deno.test("situacaoDoPrazo atrasado quando a previsao passa do prazo", () => {
  const situacao = situacaoDoPrazo(
    envio({ prazoPrevisto: "2026-12-18T12:00:00Z" }),
    AGORA,
    "2026-12-22T12:00:00Z",
  );
  assertEquals(situacao, "atrasado");
});

Deno.test("situacaoDoPrazo atrasado quando o prazo venceu em dia util", () => {
  const situacao = situacaoDoPrazo(
    envio({ prazoPrevisto: "2026-12-11T12:00:00Z", ultimoEventoEm: "2026-12-14T12:00:00Z" }),
    AGORA,
  );
  assertEquals(situacao, "atrasado");
});

Deno.test("situacaoDoPrazo parado com 2 dias uteis sem evento", () => {
  const situacao = situacaoDoPrazo(envio({ ultimoEventoEm: "2026-12-10T12:00:00Z" }), AGORA);
  assertEquals(situacao, "parado");
});

Deno.test("situacaoDoPrazo no prazo quando o evento e recente", () => {
  const situacao = situacaoDoPrazo(envio({ ultimoEventoEm: "2026-12-14T12:00:00Z" }), AGORA);
  assertEquals(situacao, "no_prazo");
});