import { describe, expect, it } from "vitest";
import {
  classificarTeste,
  cruzarIntegracoes,
  operacaoDeTeste,
  payloadDeTeste,
  situacaoDaIntegracao,
  type CadastroTransportadora,
  type CatalogoTransportadora,
} from "./saudeTransportadoras";

const cadastro = (
  extra: Partial<CadastroTransportadora> = {},
): CadastroTransportadora => ({
  id: "t-1",
  codigo_integracao: "rodonaves",
  nome_fantasia: "Rodonaves",
  razao_social: "RTE Rodonaves",
  api_disponivel: true,
  homologada: true,
  data_homologacao: "2026-12-01T00:00:00Z",
  prazo_medio_dias: 4,
  score_performance: 90,
  updated_at: "2026-12-09T10:00:00Z",
  ...extra,
});

const entrada = (
  extra: Partial<CatalogoTransportadora> = {},
): CatalogoTransportadora => ({
  slug: "rodonaves",
  label: "Rodonaves",
  operations: ["quote", "track", "coverage"],
  ...extra,
});

describe("situacaoDaIntegracao", () => {
  it("sem operação instalada não há integração, mesmo com cadastro", () => {
    expect(situacaoDaIntegracao(entrada({ operations: [] }), cadastro())).toBe(
      "sem_integracao",
    );
  });

  it("adapter instalado sem cadastro aparece como cadastro ausente", () => {
    expect(situacaoDaIntegracao(entrada(), null)).toBe("cadastro_ausente");
  });

  it("api indisponível vence homologação", () => {
    expect(
      situacaoDaIntegracao(entrada(), cadastro({ api_disponivel: false })),
    ).toBe("api_indisponivel");
  });

  it("api disponível sem homologação não é integrada", () => {
    expect(
      situacaoDaIntegracao(entrada(), cadastro({ homologada: false })),
    ).toBe("nao_homologada");
  });

  it("api disponível e homologada é integrada", () => {
    expect(situacaoDaIntegracao(entrada(), cadastro())).toBe("integrada");
  });
});

describe("cruzarIntegracoes", () => {
  it("liga cadastro ao adapter pelo codigo_integracao", () => {
    const linhas = cruzarIntegracoes([entrada()], [cadastro()]);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].cadastro?.id).toBe("t-1");
    expect(linhas[0].situacao).toBe("integrada");
    expect(linhas[0].situacaoLabel).toBe("Integrada");
  });

  it("transportadora sem adapter aparece como sem integração", () => {
    const linhas = cruzarIntegracoes(
      [
        entrada({
          slug: "total-express",
          label: "Total Express",
          operations: [],
        }),
      ],
      [],
    );
    expect(linhas[0].situacao).toBe("sem_integracao");
  });

  it("cadastro com código que nenhum adapter atende não some da tela", () => {
    const linhas = cruzarIntegracoes(
      [entrada()],
      [
        cadastro(),
        cadastro({
          id: "t-2",
          codigo_integracao: "jadlog",
          nome_fantasia: "Jadlog",
        }),
      ],
    );
    const jadlog = linhas.find((linha) => linha.slug === "jadlog");
    expect(jadlog).toBeDefined();
    expect(jadlog?.situacao).toBe("sem_integracao");
    expect(jadlog?.label).toBe("Jadlog");
  });

  it("ignora cadastro sem código de integração", () => {
    const linhas = cruzarIntegracoes(
      [entrada()],
      [cadastro({ codigo_integracao: null })],
    );
    expect(linhas).toHaveLength(1);
    expect(linhas[0].cadastro).toBeNull();
  });
});

describe("operacaoDeTeste", () => {
  it("prefere cobertura, que é a leitura mais barata da RTE", () => {
    expect(operacaoDeTeste(["quote", "track", "coverage"])).toBe("coverage");
  });

  it("cai para track quando não há cobertura", () => {
    expect(operacaoDeTeste(["book", "track"])).toBe("track");
  });

  it("sem operação de leitura não há teste possível", () => {
    expect(operacaoDeTeste(["book", "cancel"])).toBeNull();
    expect(operacaoDeTeste([])).toBeNull();
  });
});

describe("payloadDeTeste", () => {
  it("Rodonaves testa por CEP", () => {
    expect(payloadDeTeste("rodonaves", "01001000")).toEqual({
      cep: "01001000",
    });
  });

  it("demais recebem o corpo mínimo (a recusa 4xx já prova conexão)", () => {
    expect(payloadDeTeste("melhor-envio", "01001000")).toEqual({});
  });

  it("Braspress cota de verdade quando há origem cadastrada", () => {
    expect(
      payloadDeTeste("braspress", "01001000", {
        cep: "04571010",
        cnpj: "12345678000199",
      }),
    ).toEqual({
      cepOrigem: "04571010",
      cepDestino: "01001000",
      cnpjRemetente: "12345678000199",
      cnpjDestinatario: "12345678000199",
      peso: 1,
      volumes: 1,
      vlrMercadoria: 100,
      tipoFrete: "1",
      modal: "R",
      cubagem: [{ comprimento: 40, largura: 30, altura: 20, volumes: 1 }],
    });
  });

  it("Braspress sem origem manda corpo vazio (teste inconclusivo, não falso positivo)", () => {
    expect(payloadDeTeste("braspress", "01001000")).toEqual({});
    expect(
      payloadDeTeste("braspress", "01001000", { cep: "", cnpj: "" }),
    ).toEqual({});
  });
});

describe("classificarTeste", () => {
  it("envelope ok é conectado e mostra a latência", () => {
    const resultado = classificarTeste({ ok: true, latency_ms: 120 });
    expect(resultado.estado).toBe("conectado");
    expect(resultado.detalhe).toContain("120 ms");
  });

  it("4xx que não é credencial prova que a API respondeu", () => {
    const resultado = classificarTeste({
      ok: false,
      error: {
        code: "payload_invalido",
        message: "cep ausente",
        httpStatus: 422,
        retryable: false,
      },
    });
    expect(resultado.estado).toBe("respondeu_com_erro");
    expect(resultado.detalhe).toContain("422");
  });

  it("401 é problema de credencial, não de rede", () => {
    const resultado = classificarTeste({
      ok: false,
      error: { code: "nao_autorizado", httpStatus: 401, retryable: false },
    });
    expect(resultado.estado).toBe("credencial_recusada");
  });

  it("timeout tem estado próprio", () => {
    expect(
      classificarTeste({ ok: false, error: { code: "tempo_esgotado" } }).estado,
    ).toBe("tempo_esgotado");
    expect(
      classificarTeste({
        ok: false,
        error: { httpStatus: 504, retryable: true },
      }).estado,
    ).toBe("tempo_esgotado");
  });

  it("5xx é instabilidade, vale repetir", () => {
    expect(
      classificarTeste({
        ok: false,
        error: { httpStatus: 503, retryable: true },
      }).estado,
    ).toBe("instavel");
  });

  it("erro sem status nem código conhecido é indisponível", () => {
    expect(
      classificarTeste({
        ok: false,
        error: { code: "transportadora_indisponivel" },
      }).estado,
    ).toBe("indisponivel");
  });

  it("envelope com ambiente mostra hml/prd no detalhe", () => {
    const resultado = classificarTeste({
      ok: true,
      latency_ms: 90,
      environment: "hml",
    });
    expect(resultado.estado).toBe("conectado");
    expect(resultado.detalhe).toContain("ambiente hml");
  });

  it("sem ambiente o detalhe continua sendo o de antes", () => {
    const resultado = classificarTeste({ ok: true, latency_ms: 90 });
    expect(resultado.detalhe).not.toContain("ambiente");
  });
});
