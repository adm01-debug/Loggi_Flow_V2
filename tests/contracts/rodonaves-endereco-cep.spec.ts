/**
 * Contrato da resolucao de endereco por CEP (etapa 008).
 *
 * O codigo chamava `/webapi/address/zipcode`, rota que nao existe no spec da
 * selfattendance 1.99.4 — o CEP -> endereco real e `/webapi/city/zipcodeaddress`.
 * Aqui a traducao de cada fonte e o cache ficam travados.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CEP_CACHE_TTL_SECONDS,
  chaveCacheCep,
  enderecoDaBrasilApi,
  enderecoDaRte,
  enderecoDoViaCep,
  normalizaCep,
} from "../../supabase/functions/_shared/rodonaves-address.ts";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

describe("normalizacao do CEP", () => {
  it("aceita mascara e numero", () => {
    expect(normalizaCep("12345-678")).toBe("12345678");
    expect(normalizaCep(" 12345678 ")).toBe("12345678");
    expect(normalizaCep(12345678)).toBe("12345678");
  });

  it("recusa tamanho diferente de 8", () => {
    expect(normalizaCep("1234567")).toBeNull();
    expect(normalizaCep("123456789")).toBeNull();
    expect(normalizaCep("")).toBeNull();
    expect(normalizaCep(null)).toBeNull();
  });
});

describe("traducao do endereco por fonte", () => {
  it("selfattendance usa CityName e StateAbbreviation", () => {
    const e = enderecoDaRte("12345678", {
      Street: "Rua A",
      District: "Centro",
      CityName: "Sao Paulo",
      StateAbbreviation: "SP",
    });
    expect(e).toMatchObject({
      zipCode: "12345678",
      street: "Rua A",
      district: "Centro",
      city: "Sao Paulo",
      state: "SP",
      source: "rte_selfattendance",
    });
  });

  it("selfattendance sem cidade nao serve", () => {
    expect(enderecoDaRte("12345678", { Street: "Rua A" })).toBeNull();
    expect(enderecoDaRte("12345678", null)).toBeNull();
  });

  it("viacep traduz e trata CEP inexistente", () => {
    const e = enderecoDoViaCep("12345678", {
      logradouro: "Rua B",
      bairro: "Jd",
      localidade: "Campinas",
      uf: "SP",
    });
    expect(e).toMatchObject({
      street: "Rua B",
      city: "Campinas",
      state: "SP",
      source: "viacep",
    });
    expect(enderecoDoViaCep("12345678", { erro: true })).toBeNull();
    expect(enderecoDoViaCep("12345678", { erro: "true" })).toBeNull();
  });

  it("brasilapi traduz", () => {
    const e = enderecoDaBrasilApi("12345678", {
      street: "Rua C",
      neighborhood: "Vila",
      city: "Santos",
      state: "SP",
    });
    expect(e).toMatchObject({
      street: "Rua C",
      district: "Vila",
      city: "Santos",
      state: "SP",
      source: "brasilapi",
    });
    expect(enderecoDaBrasilApi("12345678", {})).toBeNull();
  });
});

describe("cache por CEP", () => {
  it("chave e TTL de um mes", () => {
    expect(chaveCacheCep("12345678")).toBe("rte:cep:12345678");
    expect(CEP_CACHE_TTL_SECONDS).toBe(2_592_000);
  });

  it("edge le o cache antes de chamar as fontes", () => {
    const bloco = edge.slice(
      edge.indexOf("async function resolveAddressByZip("),
      edge.indexOf("// R6 — MALHA DE ATENDIMENTO"),
    );
    const leitura = bloco.indexOf("redis.get(cacheKey)");
    const tentativa = bloco.indexOf("/webapi/city/zipcodeaddress");
    expect(leitura).toBeGreaterThan(-1);
    expect(tentativa).toBeGreaterThan(leitura);
  });

  it("edge grava o cache com o TTL do modulo", () => {
    expect(edge).toMatch(/redis\.set\(cacheKey, resolved, \{ ex: CEP_CACHE_TTL_SECONDS \}\)/);
  });
});

describe("endpoint real do CEP", () => {
  it("usa /webapi/city/zipcodeaddress", () => {
    const bloco = edge.slice(
      edge.indexOf("async function resolveAddressByZip("),
      edge.indexOf("// R6 — MALHA DE ATENDIMENTO"),
    );
    expect(bloco).toContain("/webapi/city/zipcodeaddress");
    expect(bloco).not.toContain("/webapi/address/zipcode");
  });

  it("getAddressByZipCode tenta a rota real e desvia para a cadeia com cache", () => {
    const bloco = edge.slice(
      edge.indexOf("async function getAddressByZipCode("),
      edge.indexOf("// tracking-steps-bot responde 403"),
    );
    expect(bloco).toContain("/webapi/city/zipcodeaddress");
    expect(bloco).toContain("withFallback(");
    expect(bloco).toContain("resolveAddressByZip(zipCode)");
  });
});
