/**
 * Contrato dos erros da Rodonaves (etapa 010).
 *
 * A RTE responde erro no padrao FluentValidation (`errors.{Campo}: string[]`),
 * com texto em ingles. Antes disso o operador via "A transportadora recusou a
 * solicitacao" sem saber qual campo estava errado. Agora o gateway devolve
 * campo + mensagem em portugues e o texto do parceiro fica so no log.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  camposDoErro,
  traduzErroDaRte,
} from "../../supabase/functions/_shared/rodonaves-errors.ts";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

const corpoValidacao = JSON.stringify({
  title: "One or more validation errors occurred.",
  status: 400,
  errors: {
    CepDestino: ["'Cep Destino' must not be empty."],
    Peso: ["'Peso' must be greater than 0."],
    TaxIdRegistration: ["'Tax Id Registration' is not a valid CNPJ."],
  },
});

describe("campos do FluentValidation", () => {
  it("extrai campo + mensagem em portugues", () => {
    const campos = camposDoErro(JSON.parse(corpoValidacao));
    expect(campos).toEqual([
      { campo: "CEP de destino", mensagem: "obrigatorio" },
      { campo: "Peso", mensagem: "deve ser maior que zero" },
      { campo: "CNPJ/CPF", mensagem: "formato invalido" },
    ]);
  });

  it("aceita mensagem unica (string) alem da lista", () => {
    const campos = camposDoErro({
      errors: { Volumes: "must be greater than 0" },
    });
    expect(campos).toEqual([
      { campo: "Volumes", mensagem: "deve ser maior que zero" },
    ]);
  });

  it("devolve lista vazia quando nao ha errors", () => {
    expect(camposDoErro({ title: "erro" })).toEqual([]);
    expect(camposDoErro(null)).toEqual([]);
    expect(camposDoErro("texto")).toEqual([]);
  });
});

describe("traducao do erro", () => {
  it("400 de validacao vira RTE_BAD_REQUEST citando os campos", () => {
    const erro = traduzErroDaRte(400, corpoValidacao);
    expect(erro?.code).toBe("RTE_BAD_REQUEST");
    expect(erro?.campos).toHaveLength(3);
    expect(erro?.mensagem).toContain("CEP de destino: obrigatorio");
    expect(erro?.mensagem).toContain("Peso: deve ser maior que zero");
  });

  it("mensagem de negocio do CNPJ vira texto claro", () => {
    const erro = traduzErroDaRte(
      422,
      JSON.stringify({ message: "Usuário não relacionado ao CNPJ informado." }),
    );
    expect(erro?.mensagem).toContain("nao esta relacionado ao CNPJ");
    expect(erro?.campos).toEqual([]);
  });

  it("unidade nao localizada aponta o CEP de destino", () => {
    const erro = traduzErroDaRte(
      400,
      JSON.stringify({
        message: "Não localizada unidade para o CEP informado",
      }),
    );
    expect(erro?.mensagem).toContain("nao localizou uma unidade");
  });

  it("destinatario inexistente pede cadastro antes da cotacao", () => {
    const erro = traduzErroDaRte(
      400,
      JSON.stringify({ message: "Cliente destinatário não encontrado" }),
    );
    expect(erro?.mensagem).toContain("Cadastre o destinatario");
  });

  it("5xx vira RTE_UPSTREAM_ERROR com convite a retentar", () => {
    const erro = traduzErroDaRte(503, "<html>Service Unavailable</html>");
    expect(erro?.code).toBe("RTE_UPSTREAM_ERROR");
    expect(erro?.mensagem).toContain("Tente novamente");
  });

  it("401/403 nao sao traduzidos aqui (tem codigo proprio)", () => {
    expect(traduzErroDaRte(401, "")).toBeNull();
    expect(
      traduzErroDaRte(403, JSON.stringify({ message: "forbidden" })),
    ).toBeNull();
  });

  it("corpo vazio ou invalido nao quebra a traducao", () => {
    expect(traduzErroDaRte(400, "")?.code).toBe("RTE_BAD_REQUEST");
    expect(traduzErroDaRte(400, "nao e json")?.campos).toEqual([]);
  });
});

describe("gateway usa a traducao", () => {
  it("apiGet e apiMutate montam o erro pelo helper", () => {
    expect(edge).toContain(
      "throw erroDoGateway(gateway, `GET ${path} failed`, res.status, body);",
    );
    expect(edge).toContain("${method} ${path} failed");
    expect(edge).toContain("function erroDoGateway(");
  });

  it("resposta devolve a mensagem publica e os campos", () => {
    expect(edge).toContain(
      "error.detalhe?.publica ?? MENSAGEM_POR_CODIGO[error.code]",
    );
    expect(edge).toContain(
      "campos: error.detalhe?.campos.length\n            ? error.detalhe.campos\n            : undefined,",
    );
  });

  it("o corpo cru do parceiro continua indo para o log, cortado em 500", () => {
    expect(edge).toContain("body: body.slice(0, 500)");
    expect(edge).toContain("body: texto.slice(0, 500)");
  });
});
