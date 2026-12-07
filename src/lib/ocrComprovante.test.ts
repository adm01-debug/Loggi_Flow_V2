import { describe, expect, it } from "vitest";
import { estadoOcrDaResposta, montarAvisoOcr } from "./ocrComprovante";

describe("estadoOcrDaResposta", () => {
  it("erro da invocação vira failed", () => {
    expect(estadoOcrDaResposta(new Error("x"), null)).toBe("failed");
  });
  it("resposta da edge com implemented=false vira not_implemented", () => {
    expect(
      estadoOcrDaResposta(null, {
        success: true,
        data: { implemented: false },
      }),
    ).toBe("not_implemented");
  });
  it("sucesso sem implemented=false vira processed", () => {
    expect(estadoOcrDaResposta(null, { success: true, data: {} })).toBe(
      "processed",
    );
  });
  it("resposta vazia ou sem success fica pending (não afirma leitura)", () => {
    expect(estadoOcrDaResposta(null, undefined)).toBe("pending");
    expect(estadoOcrDaResposta(null, null)).toBe("pending");
    expect(estadoOcrDaResposta(null, {})).toBe("pending");
  });
});

describe("montarAvisoOcr", () => {
  it("not_implemented: neutro e reaproveita o rótulo da auditoria", () => {
    const a = montarAvisoOcr("not_implemented");
    expect(a.titulo).toBe("OCR não executado");
    expect(a.detalhe).toContain("leitura automática ainda não está ativa");
    expect(a.tom).toBe("neutro");
  });
  it("failed é o único com tom de alerta", () => {
    expect(montarAvisoOcr("failed").titulo).toBe("OCR falhou");
    expect(montarAvisoOcr("failed").tom).toBe("alerta");
    expect(montarAvisoOcr("processed").tom).toBe("sucesso");
    expect(montarAvisoOcr("pending").tom).toBe("neutro");
  });
  it("desativado tem título próprio", () => {
    expect(montarAvisoOcr("desativado").titulo).toBe("OCR desativado");
  });
});
