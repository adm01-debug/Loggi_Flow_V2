import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ErrorState } from "./ErrorState";

const renderizar = (ui: React.ReactNode) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

describe("ErrorState (etapa 112)", () => {
  it("mostra o que falhou e oferece tentar de novo", () => {
    const onRetry = vi.fn();
    renderizar(<ErrorState onRetry={onRetry} detail="HTTP 500" />);

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Nao foi possivel carregar esta area")).toBeTruthy();
    expect(screen.getByText("HTTP 500")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /tentar novamente/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("oferece caminho alternativo quando informado", () => {
    renderizar(<ErrorState alternativeTo="/envios" alternativeLabel="Voltar aos envios" />);

    expect(screen.getByRole("button", { name: /voltar aos envios/i })).toBeTruthy();
  });

  it("sem retry nem alternativa mostra so a explicacao", () => {
    renderizar(<ErrorState title="Falha ao salvar" />);

    expect(screen.getByText("Falha ao salvar")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
