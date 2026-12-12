import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { buscarMock } = vi.hoisted(() => ({ buscarMock: vi.fn() }));

vi.mock("@/services/api/rastreioHistoricoService", () => ({
  rastreioHistoricoService: { buscarPorNf: buscarMock },
}));

import { RTEHistoricoRastreio } from "./RTEHistoricoRastreio";

const evento = {
  id: "e1",
  envio_id: "env-1",
  ocorrido_em: "2026-12-10T11:00:00.000Z",
  codigo_original: "12",
  fase: "em_rota",
  descricao: "Saiu para entrega",
  motivo: null,
  fonte: "rodonaves-tracking",
};

const envio = {
  id: "env-1",
  protocolo: "123",
  status_normalizado: "saiu_entrega",
  ultimo_evento_em: "2026-12-10T11:00:00.000Z",
  ultimo_evento_descricao: "Saiu para entrega",
  created_at: "2026-12-09T10:00:00.000Z",
};

describe("RTEHistoricoRastreio", () => {
  beforeEach(() => {
    buscarMock.mockReset();
  });

  it("não busca com NF-e vazia", () => {
    render(<RTEHistoricoRastreio />);
    fireEvent.click(screen.getByRole("button", { name: /buscar trilha/i }));
    expect(buscarMock).not.toHaveBeenCalled();
  });

  it("mostra a trilha sincronizada com fase e código", async () => {
    buscarMock.mockResolvedValue({
      entregaId: "ent-1",
      nfRemessa: "12345",
      envios: [envio],
      eventos: [evento],
    });
    render(<RTEHistoricoRastreio />);
    fireEvent.change(screen.getByPlaceholderText("Ex: 12345"), {
      target: { value: "12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: /buscar trilha/i }));

    expect(await screen.findByText("Saiu para entrega")).toBeTruthy();
    expect(screen.getByText(/Código 12/)).toBeTruthy();
    expect(screen.getByText("Em rota")).toBeTruthy();
    expect(buscarMock).toHaveBeenCalledWith("12345");
  });

  it("explica quando a NF-e existe mas o envio ainda não foi sincronizado", async () => {
    buscarMock.mockResolvedValue({
      entregaId: "ent-1",
      nfRemessa: "999",
      envios: [],
      eventos: [],
    });
    render(<RTEHistoricoRastreio />);
    fireEvent.change(screen.getByPlaceholderText("Ex: 12345"), {
      target: { value: "999" },
    });
    fireEvent.click(screen.getByRole("button", { name: /buscar trilha/i }));

    expect(
      await screen.findByText(/ainda não tem envio sincronizado/i),
    ).toBeTruthy();
  });

  it("mostra o erro do serviço sem quebrar a tela", async () => {
    buscarMock.mockRejectedValue(new Error("RLS bloqueou a leitura"));
    render(<RTEHistoricoRastreio />);
    fireEvent.change(screen.getByPlaceholderText("Ex: 12345"), {
      target: { value: "12345" },
    });
    fireEvent.click(screen.getByRole("button", { name: /buscar trilha/i }));

    await waitFor(() =>
      expect(screen.getByText("RLS bloqueou a leitura")).toBeTruthy(),
    );
  });
});
