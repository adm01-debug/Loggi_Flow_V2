import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" } }),
}));

import { QuotationForm } from "./QuotationForm";
import { gravarRascunho } from "@/lib/rascunhoFluxo";

interface RascunhoForm {
  estadoDestino: string;
  pesoKg: string;
  volumes: string;
  valorMercadoria: string;
}

beforeEach(() => {
  window.localStorage.clear();
});

describe("QuotationForm (etapas 090 e 093)", () => {
  it("nao restaura o rascunho em silencio ao montar", async () => {
    gravarRascunho<RascunhoForm>("cotacao-frete", "u-1", {
      estadoDestino: "SP",
      pesoKg: "12",
      volumes: "3",
      valorMercadoria: "500",
    });
    render(<QuotationForm onSubmit={vi.fn()} />);

    // O aviso aparece, mas os campos continuam vazios ate o usuario escolher.
    expect(await screen.findByText(/Rascunho de cotação/i)).toBeInTheDocument();
    expect(screen.getByLabelText("peso")).toHaveValue(null);
  });

  it("continuar de onde parei devolve o que estava preenchido", async () => {
    gravarRascunho<RascunhoForm>("cotacao-frete", "u-1", {
      estadoDestino: "SP",
      pesoKg: "12",
      volumes: "3",
      valorMercadoria: "500",
    });
    render(<QuotationForm onSubmit={vi.fn()} />);

    fireEvent.click(
      await screen.findByRole("button", { name: /continuar de onde parei/i }),
    );

    expect(screen.getByLabelText("peso")).toHaveValue(12);
    expect(screen.getByLabelText("volumes")).toHaveValue(3);
    expect(screen.getByLabelText("valor-mercadoria")).toHaveValue(500);
    expect(screen.queryByText(/Rascunho de cotação/i)).not.toBeInTheDocument();
  });

  it("comecar de novo descarta o rascunho guardado", async () => {
    gravarRascunho<RascunhoForm>("cotacao-frete", "u-1", {
      estadoDestino: "RJ",
      pesoKg: "5",
      volumes: "1",
      valorMercadoria: "0",
    });
    render(<QuotationForm onSubmit={vi.fn()} />);

    fireEvent.click(
      await screen.findByRole("button", { name: /começar de novo/i }),
    );

    expect(
      window.localStorage.getItem("rascunho:cotacao-frete:u-1"),
    ).toBeNull();
    expect(screen.getByLabelText("peso")).toHaveValue(null);
  });

  it("o que foi digitado fica guardado para a proxima sessao", async () => {
    vi.useFakeTimers();
    render(<QuotationForm onSubmit={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("peso"), {
      target: { value: "8" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    vi.useRealTimers();

    const bruto = window.localStorage.getItem("rascunho:cotacao-frete:u-1");
    expect(bruto).not.toBeNull();
    expect(JSON.parse(bruto as string).dados.pesoKg).toBe("8");
  });
});
