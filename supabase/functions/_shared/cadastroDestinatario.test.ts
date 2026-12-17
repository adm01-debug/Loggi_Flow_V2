import { assertEquals } from "jsr:@std/assert@1";
import {
  deveCadastrarDestinatario,
  documentoDeCadastro,
  linhaDeLogDoCadastro,
  montarCadastroDeCliente,
} from "./cadastroDestinatario.ts";

const clienteCompleto = {
  razao_social: "Padaria Central Ltda",
  nome_fantasia: "Padaria Central",
  cnpj: "12.345.678/0001-90",
  contato_email: "compras@padaria.com",
  contato_telefone: "11999998888",
  endereco_completo: "Rua A, 10 - Sao Paulo/SP",
};

Deno.test("documentoDeCadastro so aceita 11 ou 14 digitos", () => {
  assertEquals(documentoDeCadastro("12.345.678/0001-90"), "12345678000190");
  assertEquals(documentoDeCadastro("123.456.789-00"), "12345678900");
  assertEquals(documentoDeCadastro("123"), null);
  assertEquals(documentoDeCadastro(null), null);
});

Deno.test("montarCadastroDeCliente monta o corpo completo", () => {
  const { corpo, faltando } = montarCadastroDeCliente(clienteCompleto);
  assertEquals(faltando, []);
  assertEquals(corpo?.TaxIdRegistration, "12345678000190");
  assertEquals(corpo?.Name, "Padaria Central Ltda");
  assertEquals(corpo?.TradeName, "Padaria Central");
});

Deno.test("montarCadastroDeCliente aponta o que falta", () => {
  const { corpo, faltando } = montarCadastroDeCliente({ cnpj: "123", razao_social: "  " });
  assertEquals(corpo, null);
  assertEquals(faltando, ["CNPJ/CPF valido", "razao social"]);
});

Deno.test("cliente que ja existe na RTE nao e cadastrado", () => {
  const r = deveCadastrarDestinatario({
    encontradoNaRte: true,
    flagLigada: true,
    cliente: clienteCompleto,
  });
  assertEquals(r.cadastrar, false);
  assertEquals(r.motivo, "ja_existe_na_rte");
});

Deno.test("flag desligada bloqueia o cadastro automatico", () => {
  const r = deveCadastrarDestinatario({
    encontradoNaRte: false,
    flagLigada: false,
    cliente: clienteCompleto,
  });
  assertEquals(r.cadastrar, false);
  assertEquals(r.motivo, "flag_desligada");
});

Deno.test("cadastro incompleto nao vai para a RTE", () => {
  const r = deveCadastrarDestinatario({
    encontradoNaRte: false,
    flagLigada: true,
    cliente: { razao_social: "Sem documento" },
  });
  assertEquals(r.cadastrar, false);
  assertEquals(r.motivo, "cadastro_incompleto");
});

Deno.test("cliente novo com flag ligada e cadastrado", () => {
  const r = deveCadastrarDestinatario({
    encontradoNaRte: false,
    flagLigada: true,
    cliente: clienteCompleto,
  });
  assertEquals(r.cadastrar, true);
  assertEquals(r.motivo, "cliente_novo");
  assertEquals(r.corpo?.TaxIdRegistration, "12345678000190");
});

Deno.test("log mascara o documento e registra o resultado", () => {
  const linha = linhaDeLogDoCadastro({
    documento: "12345678000190",
    enviado: true,
    quando: new Date("2026-12-13T10:00:00.000Z"),
  });
  assertEquals(
    linha,
    "[rte-customer-save] 2026-12-13T10:00:00.000Z documento=***0190 resultado=enviado",
  );
  const falha = linhaDeLogDoCadastro({
    documento: null,
    enviado: false,
    erro: "403",
    quando: new Date("2026-12-13T10:00:00.000Z"),
  });
  assertEquals(falha.includes("resultado=falhou: 403"), true);
  assertEquals(falha.includes("sem-documento"), true);
});
