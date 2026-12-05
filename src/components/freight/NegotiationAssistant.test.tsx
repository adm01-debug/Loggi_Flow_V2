import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NegotiationAssistant } from "./NegotiationAssistant";

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const baseProps = {
  bestValue: 100,
  carrierName: "Transportadora Alfa",
  averageValue: 120,
};

describe("NegotiationAssistant — botoes com acao real", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Argumentos entrega o texto de negociacao ao canal informado", () => {
    const onNegotiate = vi.fn();
    render(<NegotiationAssistant {...baseProps} onNegotiate={onNegotiate} />);

    fireEvent.click(screen.getByRole("button", { name: /argumentos/i }));

    expect(onNegotiate).toHaveBeenCalledTimes(1);
    const mensagem = onNegotiate.mock.calls[0][0] as string;
    expect(mensagem).toContain("100.00");
    expect(mensagem).toContain("17%");
  });

  it("Aceitar Oferta chama onAccept quando a tela registra a escolha", () => {
    const onAccept = vi.fn();
    render(<NegotiationAssistant {...baseProps} onAccept={onAccept} />);

    fireEvent.click(screen.getByRole("button", { name: /aceitar oferta/i }));

    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it("sem canal na tela, Argumentos copia o texto em vez de nao fazer nada", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<NegotiationAssistant {...baseProps} />);

    fireEvent.click(screen.getByRole("button", { name: /argumentos/i }));

    expect(writeText).toHaveBeenCalledTimes(1);
  });
});
