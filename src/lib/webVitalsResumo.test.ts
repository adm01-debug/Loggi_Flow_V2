import { describe, expect, it } from "vitest";
import { classificar, formatarVital, resumirPorRota } from "@/lib/webVitalsResumo";
import type { WebVitalMedicao } from "@/lib/webVitalsMonitor";

function medicao(
  metric: WebVitalMedicao["metric"],
  value: number,
  rota = "/dashboard",
): WebVitalMedicao {
  return { metric, value, rota, quando: 1 };
}

describe("webVitalsResumo", () => {
  it("classifica cada metrica pelos limites do Core Web Vitals", () => {
    expect(classificar("LCP", 2000)).toBe("bom");
    expect(classificar("LCP", 3000)).toBe("atencao");
    expect(classificar("LCP", 5000)).toBe("ruim");
    expect(classificar("CLS", 0.05)).toBe("bom");
    expect(classificar("CLS", 0.2)).toBe("atencao");
    expect(classificar("CLS", 0.4)).toBe("ruim");
    expect(classificar("INP", null)).toBe("sem-dados");
  });

  it("agrupa por rota e usa o p75", () => {
    const resumo = resumirPorRota([
      medicao("LCP", 1000),
      medicao("LCP", 2000),
      medicao("LCP", 3000),
      medicao("LCP", 4000),
      medicao("INP", 250),
      medicao("INP", 120, "/contratos"),
    ]);

    const dashboard = resumo.find((linha) => linha.rota === "/dashboard");
    expect(dashboard?.p75.LCP).toBe(3000);
    expect(dashboard?.pior.LCP).toBe(4000);
    expect(dashboard?.amostras.LCP).toBe(4);
    expect(dashboard?.classificacao.LCP).toBe("atencao");
    expect(dashboard?.classificacao.INP).toBe("atencao");
    expect(dashboard?.classificacao.CLS).toBe("sem-dados");

    const contratos = resumo.find((linha) => linha.rota === "/contratos");
    expect(contratos?.classificacao.INP).toBe("bom");
    expect(contratos?.amostras.LCP).toBe(0);
  });

  it("coloca as rotas piores primeiro", () => {
    const resumo = resumirPorRota([
      medicao("LCP", 1000, "/boa"),
      medicao("LCP", 6000, "/ruim"),
      medicao("LCP", 3000, "/atencao"),
    ]);
    expect(resumo.map((linha) => linha.rota)).toEqual(["/ruim", "/atencao", "/boa"]);
  });

  it("formata segundos e CLS no padrao brasileiro", () => {
    expect(formatarVital("LCP", 1500)).toBe("1,5 s");
    expect(formatarVital("CLS", 0.1234)).toBe("0,12");
    expect(formatarVital("INP", null)).toBe("—");
  });
});
