import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import {
  cubagemEmMetros,
  documentoOuCep,
  documentoValido,
  somenteDigitos,
  validarCep,
  validarCnpj,
  validarCpf,
} from "./documentoBr.ts";

Deno.test("documentoOuCep devolve zeros à esquerda em CEP que veio como number", () => {
  assertEquals(documentoOuCep(1310100, 8), "01310100");
  assertEquals(documentoOuCep("01310-100", 8), "01310100");
});

Deno.test("documentoOuCep completa CNPJ incompleto e descarta lixo à esquerda", () => {
  assertEquals(documentoOuCep(36835552000167, 14), "36835552000167");
  assertEquals(documentoOuCep("x36835552000167", 14), "36835552000167");
  assertEquals(somenteDigitos("11.222.333/0001-81"), "11222333000181");
});

Deno.test("validarCnpj aceita os CNPJs reais e recusa verificador errado", () => {
  assertEquals(validarCnpj("11.222.333/0001-81"), true);
  assertEquals(validarCnpj(36835552000167), true);
  assertEquals(validarCnpj("11222333000182"), false);
  assertEquals(validarCnpj("11111111111111"), false);
  assertEquals(validarCnpj("1122233300018"), false);
});

Deno.test("validarCpf aceita CPF com verificador correto e recusa o resto", () => {
  assertEquals(validarCpf("529.982.247-25"), true);
  assertEquals(validarCpf("52998224726"), false);
  assertEquals(validarCpf("00000000000"), false);
});

Deno.test("documentoValido escolhe pelo tamanho e recusa documento curto", () => {
  assertEquals(documentoValido("52998224725"), true);
  assertEquals(documentoValido("11222333000181"), true);
  assertEquals(documentoValido("1234567890"), false);
  assertEquals(documentoValido(null), false);
});

Deno.test("validarCep exige 8 dígitos e recusa a faixa de zero", () => {
  assertEquals(validarCep("01310-100"), true);
  assertEquals(validarCep("0131010"), false);
  assertEquals(validarCep("00000000"), false);
  assertEquals(validarCep("00000000-0"), false);
});

Deno.test("cubagemEmMetros converte centímetro da caixa para metro (etapa 023)", () => {
  const [item] = cubagemEmMetros([
    { comprimento: 67, largura: 67, altura: 46, volumes: 10, unidade: "cm" },
  ]);
  assertEquals(item.comprimento, 0.67);
  assertEquals(item.largura, 0.67);
  assertEquals(item.altura, 0.46);
  assertEquals(item.volumes, 10);
});

Deno.test("cubagemEmMetros mantém metro e zera medida inválida", () => {
  const [item] = cubagemEmMetros([
    { comprimento: 0.67, largura: 0, altura: Number.NaN, volumes: 2.9 },
  ]);
  assertEquals(item.comprimento, 0.67);
  assertEquals(item.largura, 0);
  assertEquals(item.altura, 0);
  assertEquals(item.volumes, 2);
});
