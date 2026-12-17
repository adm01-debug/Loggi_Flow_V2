import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RetomadaRascunho } from "./RetomadaRascunho";

describe("RetomadaRascunho (etapa 093)", () => {
  it("mostra quando o rascunho foi salvo", () => {
    render(
      <RetomadaRascunho
        fluxo="cotação"
        salvoEm={new Date("2026-12-12T14:05:00").getTime()}
        onContinuar={() => undefined}
        onComecarDeNovo={() => undefined}
      />,
    );
    expect(screen.getByText(/Rascunho de cotação salvo em 12\/12 às 14:05/)).toBeTruthy();
  });

  it("ligar as duas escolhas ao fluxo", () => {
    const continuar = vi.fn();
    const recomecar = vi.fn();
    render(
      <RetomadaRascunho
        fluxo="coleta"
        salvoEm={Date.now()}
        onContinuar={continuar}
        onComecarDeNovo={recomecar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Continuar de onde parei/ }));
    fireEvent.click(screen.getByRole("button", { name: /Começar de novo/ }));
    expect(continuar).toHaveBeenCalledTimes(1);
    expect(recomecar).toHaveBeenCalledTimes(1);
  });
});
