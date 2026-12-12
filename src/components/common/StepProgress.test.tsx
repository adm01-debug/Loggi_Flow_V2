import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StepProgress, type Step } from "./StepProgress";

const ETAPAS: Step[] = [
  { id: "a", title: "Seleção" },
  { id: "b", title: "Upload" },
  { id: "c", title: "Processamento" },
  { id: "d", title: "Finalizado" },
];

describe("StepProgress", () => {
  it("mostra em que etapa o usuário está e quantas faltam", () => {
    render(<StepProgress steps={ETAPAS} currentStep={1} />);
    expect(screen.getByText("Etapa 2 de 4 · Upload")).toBeTruthy();
    expect(screen.getByRole("navigation").getAttribute("aria-label")).toBe(
      "Progresso do fluxo",
    );
  });

  it("não deixa voltar para uma etapa futura, mas permite voltar a uma já vista", () => {
    const visitas: number[] = [];
    render(
      <StepProgress steps={ETAPAS} currentStep={2} onStepClick={(i) => visitas.push(i)} />,
    );
    const botoes = screen.getAllByRole("button");
    const futura = botoes[3];
    fireEvent.click(futura);
    expect(visitas).toHaveLength(0);
    fireEvent.click(botoes[0]);
    expect(visitas).toEqual([0]);
  });
});
