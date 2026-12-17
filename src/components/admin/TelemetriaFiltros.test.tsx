import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TelemetriaFiltros } from "./TelemetriaFiltros";

function renderizar(
  over: Partial<Parameters<typeof TelemetriaFiltros>[0]> = {},
) {
  const props = {
    severidade: "all" as const,
    onSeveridade: vi.fn(),
    periodo: "24h" as const,
    onPeriodo: vi.fn(),
    de: undefined,
    ate: undefined,
    onDe: vi.fn(),
    onAte: vi.fn(),
    total: 0,
    ...over,
  };
  render(<TelemetriaFiltros {...props} />);
  return props;
}

describe("TelemetriaFiltros", () => {
  it("mostra quantos registros existem e o intervalo de atualização", () => {
    renderizar({ total: 128 });
    expect(screen.getByText(/128 registros/)).toBeInTheDocument();
    expect(screen.getByText(/auto-refresh 30s/)).toBeInTheDocument();
  });

  it("sem período personalizado não pede data", () => {
    renderizar();
    expect(screen.queryByRole("button", { name: /^de$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /^até$/i })).toBeNull();
  });

  it("no período personalizado abre os dois campos de data", () => {
    renderizar({ periodo: "custom" });
    expect(screen.getByRole("button", { name: /de/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /até/i })).toBeInTheDocument();
  });

  it("com data escolhida mostra o dia formatado, não o rótulo genérico", () => {
    renderizar({ periodo: "custom", de: new Date(2026, 11, 13) });
    expect(screen.getByRole("button", { name: /13\/12\/2026/ })).toBeInTheDocument();
  });

  it("o filtro de severidade reporta a opção escolhida para a tela", () => {
    const props = renderizar();
    fireEvent.keyDown(screen.getAllByRole("combobox")[0], { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: /erros/i }));
    expect(props.onSeveridade).toHaveBeenCalledWith("error");
  });

  it("o filtro de período reporta a opção escolhida para a tela", () => {
    const props = renderizar();
    fireEvent.keyDown(screen.getAllByRole("combobox")[1], { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: /personalizado/i }));
    expect(props.onPeriodo).toHaveBeenCalledWith("custom");
  });
});