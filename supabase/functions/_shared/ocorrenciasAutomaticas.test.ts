import { assert, assertEquals } from "jsr:@std/assert";
import {
  DIAS_PARA_INDENIZACAO,
  MARCA_FECHAMENTO,
  classificarExcecao,
  deveFecharOcorrencias,
  ehFaseComExcecao,
  montarOcorrenciaAutomatica,
  montarPedidoDeReversa,
  montarProtocoloDeIndenizacao,
  motivoDoFechamento,
  passoDaOcorrencia,
  posicaoDoSac,
  prazoRespostaHoras,
  valorEmReais,
} from "./ocorrenciasAutomaticas.ts";

Deno.test("093: fase extraviado vira extravio critico sem depender do texto", () => {
  assertEquals(classificarExcecao({ fase: "extraviado", descricao: null }), {
    tipo: "extravio",
    critica: true,
    fonte: "fase",
  });
});

Deno.test("093: fase devolvido vira devolucao critica", () => {
  assertEquals(classificarExcecao({ fase: "devolvido", descricao: "retorno" }), {
    tipo: "devolucao",
    critica: true,
    fonte: "fase",
  });
});

Deno.test("093: descricao do evento define o tipo dentro da fase ocorrencia", () => {
  assertEquals(
    classificarExcecao({ fase: "ocorrencia", descricao: "DESTINATÁRIO AUSENTE" })?.tipo,
    "ausente",
  );
  assertEquals(
    classificarExcecao({ fase: "ocorrencia", descricao: "Endereco incorreto" })?.tipo,
    "endereco_incorreto",
  );
  assertEquals(
    classificarExcecao({ fase: "ocorrencia", descricao: "Recusa de recebimento" })?.tipo,
    "recusa",
  );
  assertEquals(
    classificarExcecao({ fase: "ocorrencia", descricao: "Embalagem avariada" })?.tipo,
    "avaria",
  );
});

Deno.test("093: extravio vence avaria quando o texto tem os dois", () => {
  assertEquals(
    classificarExcecao({ fase: "ocorrencia", descricao: "Volume avariado e extraviado" })?.tipo,
    "extravio",
  );
});

Deno.test("093: ocorrencia sem palavra conhecida entra como outros", () => {
  assertEquals(classificarExcecao({ fase: "ocorrencia", descricao: "greve na filial" }), {
    tipo: "outros",
    critica: false,
    fonte: "fase",
  });
});

Deno.test("093: frete andando normalmente nao gera ocorrencia", () => {
  assertEquals(classificarExcecao({ fase: "em_rota", descricao: "saiu para entrega" }), null);
  assertEquals(classificarExcecao({ fase: null, descricao: "ausente" }), null);
});

Deno.test("093: a ocorrencia automatica leva prazo, proximo passo e a marca critica", () => {
  const agora = new Date("2026-12-13T15:00:00Z");
  const ocorrencia = montarOcorrenciaAutomatica({
    entregaId: "entrega-1",
    classificacao: { tipo: "extravio", critica: true, fonte: "fase" },
    descricaoDoEvento: "Volume não localizado na filial",
    fase: "extraviado",
    transportadora: "Braspress",
    valorNf: 1234.56,
    agora,
  });

  assertEquals(ocorrencia.entrega_id, "entrega-1");
  assertEquals(ocorrencia.tipo_ocorrencia, "extravio");
  assertEquals(ocorrencia.resolvida, false);
  assert(ocorrencia.acao_tomada.startsWith("ALERTA CRÍTICO"));
  assert(ocorrencia.acao_tomada.includes("Próximo passo: Abrir indenização"));
  assert(ocorrencia.descricao.includes("Volume não localizado na filial"));
  assert(ocorrencia.descricao.includes("Prazo de resposta do SAC: 48h"));
  assert(ocorrencia.acao_tomada.includes("Pedido de indenização aberto"));
});

Deno.test("093: ocorrencia nao critica nao recebe a marca de alerta", () => {
  const ocorrencia = montarOcorrenciaAutomatica({
    entregaId: "entrega-2",
    classificacao: { tipo: "ausente", critica: false, fonte: "descricao" },
    descricaoDoEvento: null,
    fase: "ocorrencia",
    transportadora: "Braspress",
  });
  assert(!ocorrencia.acao_tomada.startsWith("ALERTA CRÍTICO"));
  assert(ocorrencia.descricao.includes("Sem descrição enviada pela transportadora"));
});

Deno.test("103: indenizacao so existe para extravio e avaria", () => {
  const agora = new Date("2026-12-13T15:00:00Z");
  assertEquals(montarProtocoloDeIndenizacao({ tipo: "ausente", valorNf: 10, agora }), null);
  const comValor = montarProtocoloDeIndenizacao({ tipo: "avaria", valorNf: 250.5, agora });
  assert(comValor !== null);
  assert(comValor.includes("R$"));
  assert(comValor.includes(`${DIAS_PARA_INDENIZACAO} dias`));
  const semValor = montarProtocoloDeIndenizacao({ tipo: "extravio", valorNf: null, agora });
  assert(semValor !== null);
  assert(semValor.includes("não informado"));
});

Deno.test("103: valorEmReais ignora valor ausente ou zerado", () => {
  assertEquals(valorEmReais(null), null);
  assertEquals(valorEmReais(0), null);
  // `toLocaleString` usa espaco nao-quebravel entre simbolo e numero.
  assertEquals(valorEmReais(19.9)?.replace(/\u00a0/g, " "), "R$ 19,90");
});

Deno.test("094: fechar sozinho quando o frete volta a andar", () => {
  assertEquals(deveFecharOcorrencias("em_rota"), true);
  assertEquals(deveFecharOcorrencias("entregue"), true);
  assertEquals(deveFecharOcorrencias("distribuicao"), true);
  assertEquals(deveFecharOcorrencias("ocorrencia"), false);
  assertEquals(deveFecharOcorrencias("extraviado"), false);
  assertEquals(deveFecharOcorrencias("devolvido"), false);
  assertEquals(deveFecharOcorrencias(null), false);
  assertEquals(ehFaseComExcecao("devolvido"), true);
  assertEquals(ehFaseComExcecao("coletado"), false);
});

Deno.test("094: o fechamento automatico se identifica na acao tomada", () => {
  assert(motivoDoFechamento("em_rota").startsWith(MARCA_FECHAMENTO));
  assert(motivoDoFechamento(null).includes("fase desconhecida"));
});

Deno.test("102: recusa e devolucao abrem logistica reversa", () => {
  const agora = new Date("2026-12-13T15:00:00Z");
  const recusa = montarPedidoDeReversa({
    entregaId: "entrega-3",
    clienteId: "cliente-9",
    tipo: "recusa",
    descricaoDoEvento: "Cliente recusou a carga",
    agora,
  });
  assertEquals(recusa?.status, "pendente");
  assertEquals(recusa?.prioridade, "alta");
  assertEquals(recusa?.motivo, "recusa");
  assertEquals(recusa?.cliente_id, "cliente-9");
  assert((recusa?.descricao_detalhada ?? "").includes("Cliente recusou a carga"));

  const devolucao = montarPedidoDeReversa({
    entregaId: "entrega-4",
    tipo: "devolucao",
    descricaoDoEvento: null,
  });
  assertEquals(devolucao?.motivo, "devolucao");
  assertEquals(devolucao?.prioridade, "normal");
  assertEquals(devolucao?.cliente_id, null);

  assertEquals(
    montarPedidoDeReversa({
      entregaId: "entrega-5",
      tipo: "ausente",
      descricaoDoEvento: null,
    }),
    null,
  );
});

Deno.test("105: cronometro do SAC cobre os quatro estados", () => {
  const criadaEm = "2026-12-13T12:00:00Z";
  const noPrazo = posicaoDoSac({
    tipo: "ausente",
    criadaEm,
    agora: new Date("2026-12-13T20:00:00Z"),
  });
  assertEquals(noPrazo?.situacao, "aberta_no_prazo");
  assertEquals(noPrazo?.vencida, false);
  assertEquals(noPrazo?.horasAbertas, 8);

  const vencida = posicaoDoSac({
    tipo: "ausente",
    criadaEm,
    agora: new Date("2026-12-14T13:00:00Z"),
  });
  assertEquals(vencida?.situacao, "aberta_vencida");
  assertEquals(vencida?.vencida, true);

  const respondidaNoPrazo = posicaoDoSac({
    tipo: "ausente",
    criadaEm,
    resolvidaEm: "2026-12-13T20:00:00Z",
    agora: new Date("2026-12-20T20:00:00Z"),
  });
  assertEquals(respondidaNoPrazo?.situacao, "respondida_no_prazo");
  assertEquals(respondidaNoPrazo?.vencida, false);

  const respondidaFora = posicaoDoSac({
    tipo: "extravio",
    criadaEm,
    resolvidaEm: "2026-12-20T20:00:00Z",
    agora: new Date("2026-12-21T20:00:00Z"),
  });
  assertEquals(respondidaFora?.situacao, "respondida_fora_do_prazo");
  assertEquals(respondidaFora?.vencida, true);

  assertEquals(posicaoDoSac({ tipo: "ausente", criadaEm: "nao-e-data" }), null);
});

Deno.test("105: prazo por tipo tem default para tipo desconhecido", () => {
  assertEquals(prazoRespostaHoras("extravio"), 48);
  assertEquals(prazoRespostaHoras("ausente"), 24);
  assertEquals(prazoRespostaHoras("digitado-a-mao"), 48);
  assertEquals(prazoRespostaHoras(null), 48);
});

Deno.test("095: todo tipo tem proximo passo, inclusive o desconhecido", () => {
  assertEquals(passoDaOcorrencia("ausente").acao, "reagendar_entrega");
  assertEquals(passoDaOcorrencia("endereco_incorreto").acao, "confirmar_endereco");
  assertEquals(passoDaOcorrencia("recusa").acao, "abrir_devolucao");
  assertEquals(passoDaOcorrencia("devolucao").acao, "abrir_devolucao");
  assertEquals(passoDaOcorrencia("avaria").acao, "abrir_indenizacao");
  assertEquals(passoDaOcorrencia("extravio").acao, "abrir_indenizacao");
  assertEquals(passoDaOcorrencia("atraso").acao, "cobrar_transportadora");
  assertEquals(passoDaOcorrencia("documentacao").acao, "tratar_manual");
  assertEquals(passoDaOcorrencia("outros").acao, "tratar_manual");
  assertEquals(passoDaOcorrencia("tipo-novo").acao, "tratar_manual");
  assertEquals(passoDaOcorrencia(null).rotulo, "Analisar ocorrência");
});
