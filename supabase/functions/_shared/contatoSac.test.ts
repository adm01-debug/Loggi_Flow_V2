import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import {
  linkMailto,
  linkWhatsapp,
  montarEmailSac,
  montarMensagemWhatsapp,
  montarPedidoDeComprovante,
} from "./contatoSac.ts";

const dados = {
  tipoOcorrencia: "ausente",
  descricao: "DESTINATARIO AUSENTE - 2a tentativa as 14h",
  abertaEm: "2026-12-13T12:00:00.000Z",
  numeroEntrega: "ENT-2026-0500",
  nfRemessa: "123456",
  chaveNfe: "35261233000191000155550010000123461000123467",
  codigoRastreamento: "BRP-777888",
  enderecoEntrega: "Rua das Flores, 100 - Sao Paulo/SP",
  volumes: 3,
  pesoKg: 12.5,
  valorNf: 1899.9,
  agora: new Date("2026-12-13T14:00:00.000Z"),
};

Deno.test("096: e-mail do SAC leva NF, CT-e e pedido no corpo", () => {
  const email = montarEmailSac(dados);
  assertStringIncludes(email.assunto, "ENT-2026-0500");
  assertStringIncludes(email.corpo, "NF: 123456");
  assertStringIncludes(email.corpo, "CT-e/rastreio: BRP-777888");
  assertStringIncludes(email.corpo, "Pedido/entrega: ENT-2026-0500");
  assertStringIncludes(email.corpo, "Ação esperada: Reagendar entrega");
});

Deno.test("096: prazo do tipo aparece no e-mail", () => {
  assertStringIncludes(montarEmailSac(dados).corpo, "24h a contar da abertura");
});

Deno.test("096: chave da NF-e entra quando existe", () => {
  assertStringIncludes(montarEmailSac(dados).corpo, "Chave NF-e: 35261233000191000155550010000123461000123467");
});

Deno.test("096: frete sem NF ainda monta e-mail valido", () => {
  const email = montarEmailSac({ tipoOcorrencia: "outros", abertaEm: dados.abertaEm });
  assertStringIncludes(email.corpo, "NF: -");
  assertStringIncludes(email.corpo, "Pedido/entrega: -");
});

Deno.test("097: pedido de comprovante pede canhoto/foto", () => {
  const pedido = montarPedidoDeComprovante(dados);
  assertStringIncludes(pedido.assunto, "comprovante");
  assertStringIncludes(pedido.corpo, "canhoto assinado");
  assertStringIncludes(pedido.corpo, "CT-e/rastreio: BRP-777888");
});

Deno.test("104: WhatsApp e curto e traz o que a transportadora precisa", () => {
  const msg = montarMensagemWhatsapp(dados);
  assertStringIncludes(msg, "*Promo Brindes - ocorrência de transporte*");
  assertStringIncludes(msg, "Pedido: ENT-2026-0500");
  assertStringIncludes(msg, "Precisamos de: Reagendar entrega");
  assertStringIncludes(msg, "Retorno em até 24h");
});

Deno.test("104: avaria usa prazo de 48h", () => {
  const msg = montarMensagemWhatsapp({ ...dados, tipoOcorrencia: "avaria" });
  assertStringIncludes(msg, "Retorno em até 48h");
});

Deno.test("link mailto codifica assunto e corpo", () => {
  const link = linkMailto({ assunto: "Ocorrência teste", corpo: "linha 1\nlinha 2" });
  assertStringIncludes(link, "mailto:?subject=");
  assertStringIncludes(link, encodeURIComponent("Ocorrência teste"));
  assertStringIncludes(link, encodeURIComponent("linha 1\nlinha 2"));
});

Deno.test("link wa.me usa telefone quando informado", () => {
  assertEquals(linkWhatsapp("oi", "(11) 99999-8888").startsWith("https://wa.me/11999998888?text="), true);
  assertEquals(linkWhatsapp("oi").startsWith("https://wa.me/?text="), true);
});
