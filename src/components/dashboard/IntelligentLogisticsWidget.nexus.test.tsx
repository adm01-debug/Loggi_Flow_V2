import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// E043 / D35: `user_levels.nexus_score` nasce em 0 e nada o recalcula, entao o
// card "Eficiencia de Rede" mostrava 0% para todo mundo - numero inventado com
// cara de medicao. Agora, sem nota calculada, ele diz "sem dados".

const nexus = vi.hoisted(() => ({ valor: null as number | null }));

vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ nexusScore: nexus.valor }),
}));

vi.mock("@/hooks/logistics/useLogisticsIntelligence", () => ({
  useLogisticsIntelligence: () => ({
    healthScore: null,
    optimizations: [],
  }),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => () => {},
}));

import { IntelligentLogisticsWidget } from "./IntelligentLogisticsWidget";

describe("IntelligentLogisticsWidget - Nexus Score (E043)", () => {
  it("sem nota calculada escreve 'sem dados' e nunca 0%", () => {
    nexus.valor = null;
    render(<IntelligentLogisticsWidget />);
    const valor = screen.getByTestId("nexus-score-valor");
    expect(valor.textContent).toContain("sem dados");
    expect(valor.textContent).not.toContain("%");
  });

  it("com nota calculada mostra o numero e o simbolo de porcentagem", () => {
    nexus.valor = 42;
    render(<IntelligentLogisticsWidget />);
    const valor = screen.getByTestId("nexus-score-valor");
    expect(valor.textContent).toContain("42");
    expect(valor.textContent).toContain("%");
    expect(valor.textContent).not.toContain("sem dados");
  });
});