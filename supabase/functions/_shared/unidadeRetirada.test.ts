import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { describe, it } from "https://deno.land/std@0.224.0/testing/bdd.ts";

import {
  cepDoEndereco,
  cepFormatado,
  localDeRetirada,
  mensagemDeRetirada,
  unidadeDeRetirada,
} from "./unidadeRetirada.ts";

describe("cepDoEndereco", () => {
  it("pega o CEP com hifen no fim do endereco", () => {
    assertEquals(
      cepDoEndereco("Rua A, 100 - Vila Guilherme, Sao Paulo - SP, 02040-000"),
      "02040000",
    );
  });

  it("aceita CEP sem hifen e ignora numero de 8 digitos no meio", () => {
    assertEquals(cepDoEndereco("Av. Brasil 12345678 - Centro, Rio - RJ, 20040002"), "20040002");
    assertEquals(cepDoEndereco("Rua A, 10 - Centro"), null);
    assertEquals(cepDoEndereco(null), null);
  });

  it("prefere o ultimo CEP quando o endereco tem dois", () => {
    assertEquals(cepDoEndereco("CEP 01001000 antigo, atual 02040-000"), "02040000");
  });
});

describe("cepFormatado", () => {
  it("formata 8 digitos e recusa o resto", () => {
    assertEquals(cepFormatado("02040000"), "02040-000");
    assertEquals(cepFormatado("0204000"), null);
    assertEquals(cepFormatado(null), null);
  });
});

describe("localDeRetirada", () => {
  const unidade = unidadeDeRetirada({
    codigo: "CWB",
    nome: "Rodonaves Curitiba",
    cidade: "Curitiba",
    uf: "PR",
    logradouro: "Rua B",
    numero: "200",
    complemento: "Galpao 2",
    bairro: "Cidade Industrial",
    cep: "81260000",
    telefone: "41 3333-0000",
    horario_funcionamento: "seg-sex 8h-18h",
  });

  it("monta endereco, cidade e CEP formatado", () => {
    const local = localDeRetirada(unidade);
    assertEquals(local.disponivel, true);
    assertEquals(local.endereco, "Rua B, 200 - Galpao 2, Cidade Industrial");
    assertEquals(local.cidadeUf, "Curitiba/PR");
    assertEquals(local.cepFormatado, "81260-000");
    assertEquals(local.pendencias, []);
  });

  it("sem logradouro fica indisponivel e lista o que falta", () => {
    const local = localDeRetirada(unidadeDeRetirada({ codigo: "CWB" }));
    assertEquals(local.disponivel, false);
    assertEquals(local.endereco, null);
    assertEquals(local.pendencias, ["logradouro", "numero", "cidade"]);
  });
});

describe("mensagemDeRetirada", () => {
  const local = localDeRetirada(
    unidadeDeRetirada({
      codigo: "CWB",
      nome: "Rodonaves Curitiba",
      cidade: "Curitiba",
      uf: "PR",
      logradouro: "Rua B",
      numero: "200",
      bairro: "Cidade Industrial",
      telefone: "41 3333-0000",
    }),
  );

  it("inclui endereco, telefone e pedido", () => {
    const mensagem = mensagemDeRetirada({ numeroEntrega: "NF-900", local });
    const texto = mensagem ?? "";
    assertEquals(texto.includes("NF-900"), true);
    assertEquals(texto.includes("Rodonaves Curitiba"), true);
    assertEquals(texto.includes("Rua B, 200, Cidade Industrial"), true);
    assertEquals(texto.includes("41 3333-0000"), true);
  });

  it("nao gera mensagem sem endereco", () => {
    assertEquals(
      mensagemDeRetirada({
        numeroEntrega: "NF-900",
        local: localDeRetirada(unidadeDeRetirada({ codigo: "CWB" })),
      }),
      null,
    );
  });
});
