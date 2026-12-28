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

  it("ancora o nome de cada etapa no próprio círculo", () => {
    render(<StepProgress steps={ETAPAS} currentStep={1} />);
    const circulos = screen.getAllByRole("button");
    ETAPAS.forEach((etapa, i) => {
      const nome = screen.getByTitle(etapa.title);
      const ancora = circulos[i].parentElement as HTMLElement;
      expect(ancora.classList.contains("relative")).toBe(true);
      expect(ancora.contains(nome)).toBe(true);
      expect(nome.parentElement?.classList.contains("top-full")).toBe(true);
    });
  });

  it("centraliza os nomes, menos o primeiro, que não pode vazar pela esquerda", () => {
    render(<StepProgress steps={ETAPAS} currentStep={1} />);
    const caixa = (titulo: string) =>
      screen.getByTitle(titulo).parentElement as HTMLElement;
    expect(caixa("Seleção").classList.contains("left-0")).toBe(true);
    expect(caixa("Seleção").classList.contains("-translate-x-1/2")).toBe(false);
    ETAPAS.slice(1).forEach((etapa) => {
      expect(caixa(etapa.title).classList.contains("-translate-x-1/2")).toBe(
        true,
      );
    });
  });

  it("reserva o espaço dos nomes abaixo da fileira só de sm para cima", () => {
    render(<StepProgress steps={ETAPAS} currentStep={1} />);
    expect(screen.getByRole("navigation").classList.contains("sm:pb-6")).toBe(
      true,
    );
  });

  it("não reserva espaço nem ancora nomes na variante vertical", () => {
    render(<StepProgress steps={ETAPAS} currentStep={1} variant="vertical" />);
    expect(screen.getByRole("navigation").classList.contains("sm:pb-6")).toBe(
      false,
    );
    expect(
      screen
        .getAllByRole("button")[0]
        .parentElement?.classList.contains("relative"),
    ).toBe(false);
    expect(screen.queryByTitle("Upload")).toBeNull();
  });
});
