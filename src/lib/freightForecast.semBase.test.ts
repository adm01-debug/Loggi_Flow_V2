import { describe, expect, it } from "vitest";
import { gerarInsightsFrete } from "@/lib/freightForecast";

/**
 * E036 do plano de 200 etapas: indicador vazio nao pode parecer desempenho
 * bom nem ruim. Antes, `consolidacao` sem base virava economia de 30% do
 * frete e o painel de SLA mostrava 100% no prazo sem nenhuma entrega.
 */
describe("economia de consolidacao sem base de calculo (E035/E036)", () => {
  const vazio = {
    abusivos: [],
    consolidacao: [],
    melhorTransportadora: {},
    variacaoProjetada: null,
  };

  it("consolidacao com potentialSavings nulo nao gera insight de economia", () => {
    const insights = gerarInsightsFrete({
      ...vazio,
      consolidacao: [
        {
          estado: "PR",
          cidade: "Curitiba",
          potentialSavings: null,
          totalCost: 4200,
        },
      ],
    });
    expect(insights.map((i) => i.id)).not.toContain("consolidacao");
  });

  it("consolidacao com valor medido continua gerando o insight", () => {
    const insights = gerarInsightsFrete({
      ...vazio,
      consolidacao: [
        { estado: "PR", cidade: "Curitiba", potentialSavings: 900 },
      ],
    });
    expect(insights.map((i) => i.id)).toContain("consolidacao");
  });
});