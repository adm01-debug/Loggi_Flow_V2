import { describe, expect, it } from "vitest";
import {
  FLUXOS,
  indicadorAbandonoPorEtapa,
  indicadorVoltarPorTela,
  indicadoresDeNavegacao,
} from "./indicadores";

describe("indicadores de navegacao (etapa 195)", () => {
  it("define os seis indicadores pedidos, sem repetir id", () => {
    const indicadores = indicadoresDeNavegacao();
    expect(indicadores).toHaveLength(6);
    const ids = indicadores.map((i) => i.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids).toContain("voltar_por_tela");
    expect(ids).toContain("abandono_por_etapa");
    expect(ids).toContain("tempo_primeira_acao");
    expect(ids).toContain("repeticao_de_clique");
    expect(ids).toContain("erro_por_campo");
    expect(ids).toContain("conclusao_por_fluxo");
  });

  it("cada consulta le telemetry_logs e so faz leitura", () => {
    for (const indicador of indicadoresDeNavegacao()) {
      expect(indicador.consulta).toContain("telemetry_logs");
      expect(indicador.consulta).toContain("'navegacao'");
      const texto = indicador.consulta.trim().toLowerCase();
      expect(texto.startsWith("select") || texto.startsWith("with")).toBe(true);
      expect(indicador.consulta.toLowerCase()).not.toContain("insert into");
      expect(indicador.consulta.toLowerCase()).not.toContain("delete from");
    }
  });

  it("mapeia os oito fluxos da etapa 085, todos com mais de uma etapa", () => {
    expect(FLUXOS).toHaveLength(8);
    for (const fluxo of FLUXOS) {
      expect(fluxo.etapas.length).toBeGreaterThan(1);
    }
  });

  it("abandono por etapa cobre todos os fluxos e suas etapas", () => {
    const consulta = indicadorAbandonoPorEtapa().consulta;
    for (const fluxo of FLUXOS) {
      expect(consulta).toContain(`'${fluxo.id}'`);
      for (const etapa of fluxo.etapas) {
        expect(consulta).toContain(`'${etapa}'`);
      }
    }
  });

  it("a janela de dias entra na consulta", () => {
    expect(indicadorVoltarPorTela(30).consulta).toContain("30 days");
    expect(indicadorVoltarPorTela(7).consulta).toContain("7 days");
  });
});
