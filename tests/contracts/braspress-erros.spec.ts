// Erros da Braspress traduzidos — etapa 030 do
// PLANO_BRASPRESS_MULTITRANSPORTADORAS_200_ETAPAS.
//
// A doc oficial (§4.5) define o corpo de erro como
// `{ statusCode, message, dateTime, errorList }`. Sem tradução o operador lê
// "Braspress respondeu 400"; com ela lê o motivo que a transportadora escreveu.
import { describe, expect, it } from "vitest";

import {
  codigoDoStatus,
  interpretarErroBraspress,
} from "../../supabase/functions/_shared/braspressErros";

describe("interpretarErroBraspress", () => {
  it("401 com 'Authentication failed' aponta as secrets de credencial", () => {
    const erro = interpretarErroBraspress(
      {
        statusCode: 401,
        message: "Authentication failed",
        dateTime: "2026-12-12T10:00:00",
        errorList: null,
      },
      401,
    );

    expect(erro?.code).toBe("credencial_recusada");
    expect(erro?.message).toContain("BRASPRESS_USER");
    expect(erro?.message).toContain("BRASPRESS_PASS");
    expect(erro?.carrierCode).toBe("401");
  });

  it("CEP sem cobertura traduz e preserva os detalhes que nao conhece", () => {
    const erro = interpretarErroBraspress({
      statusCode: 400,
      message: "CEP destino sem cobertura",
      errorList: ["CEP destino sem cobertura", "consulte a tabela de CEPs atendidos"],
    });

    expect(erro?.code).toBe("payload_invalido");
    expect(erro?.message).toContain("nao atende o CEP de destino");
    expect(erro?.message).toContain("consulte a tabela de CEPs atendidos");
    // O detalhe traduzido nao se repete na cauda.
    expect(erro?.message.match(/nao atende o CEP de destino/g)).toHaveLength(1);
  });

  it("errorList com objetos tambem vira texto", () => {
    const erro = interpretarErroBraspress({
      statusCode: 422,
      errorList: [{ message: "Peso excede limite do modal" }],
    });

    expect(erro?.message).toContain("passa do limite aceito");
  });

  it("resposta 200 sem nada de erro continua sendo sucesso (null)", () => {
    expect(interpretarErroBraspress({ prazo: 3, valor: 42.5 })).toBeNull();
    expect(interpretarErroBraspress({ valor: "R$ 42,50" }, 200)).toBeNull();
    expect(interpretarErroBraspress(null)).toBeNull();
    expect(interpretarErroBraspress("texto puro")).toBeNull();
  });

  it("corpo vazio com HTTP de erro ainda explica o status", () => {
    const erro = interpretarErroBraspress({}, 500);

    expect(erro?.code).toBe("transportadora_indisponivel");
    expect(erro?.message).toContain("500");
    expect(erro?.carrierCode).toBe("500");
  });

  it("statusCode do corpo vence o HTTP quando os dois existem", () => {
    const erro = interpretarErroBraspress(
      { statusCode: 401, message: "Unauthorized" },
      400,
    );

    expect(erro?.code).toBe("credencial_recusada");
  });
});

describe("codigoDoStatus", () => {
  it.each([
    [401, "credencial_recusada"],
    [403, "credencial_recusada"],
    [400, "payload_invalido"],
    [422, "payload_invalido"],
    [429, "limite_excedido"],
    [500, "transportadora_indisponivel"],
    [503, "transportadora_indisponivel"],
    [418, "transportadora_recusou"],
    [undefined, "transportadora_recusou"],
  ])("%s -> %s", (status, esperado) => {
    expect(codigoDoStatus(status as number | undefined)).toBe(esperado);
  });
});