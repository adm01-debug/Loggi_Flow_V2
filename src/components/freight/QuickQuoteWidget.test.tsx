import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QuickQuoteWidget } from "./QuickQuoteWidget";

// O widget existia em `src/components/freight/` sem nenhuma tela que o
// renderizasse e sem tratamento de falha: um erro do provedor deixava o botao
// girando para sempre e uma consulta sem tabela nao dizia nada. Estes testes
// fixam os tres estados que a tela precisa mostrar.

// Radix Select chama scrollIntoView, que o jsdom nao tem (mesmo polyfill de
// tests/contracts/ia-historico-persistente.spec.tsx).
Element.prototype.scrollIntoView = vi.fn();

const calculateQuotations = vi.fn();

vi.mock("@/hooks/logistics/useFreightQuotation", () => ({
  useFreightQuotation: () => ({ calculateQuotations }),
}));

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m) } }));

async function cotar(uf = "SP", peso = "10") {
  render(<QuickQuoteWidget />);
  fireEvent.click(screen.getByRole("combobox"));
  fireEvent.click(await screen.findByRole("option", { name: uf }));
  fireEvent.change(screen.getByPlaceholderText("kg"), {
    target: { value: peso },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cotar" }));
}

describe("QuickQuoteWidget", () => {
  beforeEach(() => {
    calculateQuotations.mockReset();
    toastError.mockReset();
  });

  it("mostra as tres melhores cotacoes", async () => {
    calculateQuotations.mockResolvedValue([
      {
        transportadora_id: "t-1",
        transportadora_nome: "Rodonaves",
        valor_total: 120.4,
        prazo_dias: 3,
      },
      {
        transportadora_id: "t-2",
        transportadora_nome: "Braspress",
        valor_total: 150,
        prazo_dias: 2,
      },
      {
        transportadora_id: "t-3",
        transportadora_nome: "Jadlog",
        valor_total: 180,
        prazo_dias: 1,
      },
      {
        transportadora_id: "t-4",
        transportadora_nome: "Quarta",
        valor_total: 200,
        prazo_dias: 1,
      },
    ]);

    await cotar();

    expect(await screen.findByText("Rodonaves")).toBeTruthy();
    expect(screen.getByText("R$120")).toBeTruthy();
    expect(screen.queryByText("Quarta")).toBeNull();
    expect(calculateQuotations).toHaveBeenCalledWith({
      estado_destino: "SP",
      peso_kg: 10,
    });
  });

  it("avisa quando nenhuma transportadora tem tabela", async () => {
    calculateQuotations.mockResolvedValue([]);

    await cotar("RJ");

    expect(
      await screen.findByText("Nenhuma transportadora com tabela para RJ."),
    ).toBeTruthy();
  });

  it("mostra erro e libera o botao quando a cotacao falha", async () => {
    calculateQuotations.mockRejectedValue(new Error("rede caiu"));

    await cotar();

    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("Nao foi possivel cotar agora");
    // Mensagem do provedor nao vaza para a tela.
    expect(alerta.textContent).not.toContain("rede caiu");
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Cotar" }).hasAttribute("disabled"),
      ).toBe(false),
    );
  });

  it("recusa peso zero antes de chamar o provedor", async () => {
    await cotar("SP", "0");

    expect(calculateQuotations).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith("Peso tem de ser maior que zero");
  });
});
