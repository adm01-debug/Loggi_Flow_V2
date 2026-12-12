import { assertEquals } from "jsr:@std/assert";
import {
  camposFaltando,
  mensagemDeFechamentoIncompleto,
  protocoloDaResposta,
  somenteDigitos,
} from "./cotacaoFechamento.ts";

Deno.test("camposFaltando lista os tres campos quando o body esta vazio", () => {
  assertEquals(camposFaltando({}), [
    "CNPJ do destinatario".replace("destinatario", "destinat\u00e1rio"),
    "nome do contato",
    "telefone do contato",
  ]);
});

Deno.test("camposFaltando aceita CNPJ de 14 e CPF de 11 digitos", () => {
  const base = { ContactName: "Maria", ContactPhone: "11999998888" };
  assertEquals(
    camposFaltando({ ...base, RecipientTaxIdRegistration: "12.345.678/0001-90" }),
    [],
  );
  assertEquals(
    camposFaltando({ ...base, RecipientTaxIdRegistration: "12345678901" }),
    [],
  );
});

Deno.test("camposFaltando recusa documento com tamanho invalido", () => {
  assertEquals(
    camposFaltando({
      RecipientTaxIdRegistration: "123",
      ContactName: "Maria",
      ContactPhone: "11999998888",
    }),
    ["CNPJ do destinat\u00e1rio"],
  );
});

Deno.test("camposFaltando trata contato em branco como ausente", () => {
  assertEquals(
    camposFaltando({
      RecipientTaxIdRegistration: "12345678000190",
      ContactName: "   ",
      ContactPhone: "11999998888",
    }),
    ["nome do contato"],
  );
});

Deno.test("mensagemDeFechamentoIncompleto nomeia o que falta", () => {
  const msg = mensagemDeFechamentoIncompleto(["telefone do contato"]);
  assertEquals(msg.includes("telefone do contato"), true);
  assertEquals(msg.includes("Protocol"), false);
});

Deno.test("somenteDigitos descarta mascara e aceita numero", () => {
  assertEquals(somenteDigitos("12.345.678/0001-90"), "12345678000190");
  assertEquals(somenteDigitos(12345678000190), "12345678000190");
  assertEquals(somenteDigitos(null), "");
});

Deno.test("protocoloDaResposta acha o numero em data/Data/Result", () => {
  assertEquals(protocoloDaResposta({ data: { ProtocolNumber: "123" } }), "123");
  assertEquals(protocoloDaResposta({ Data: { protocolNumber: " 456 " } }), "456");
  assertEquals(
    protocoloDaResposta({ Result: { Cotacao: { Protocol: "789" } } }),
    "789",
  );
  assertEquals(protocoloDaResposta({ Data: { ProtocolNumber: 456 } }), "456");
});

Deno.test("protocoloDaResposta devolve null sem protocolo", () => {
  assertEquals(protocoloDaResposta({ data: { Valor: 100 } }), null);
  assertEquals(protocoloDaResposta(null), null);
  assertEquals(protocoloDaResposta("protocolo 123"), null);
});
