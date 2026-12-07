import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ReceiptAuditPanel } from "./ReceiptAuditPanel";

const estado = vi.hoisted(() => ({
  filtros: [] as string[],
  retorno: {
    data: [] as unknown[],
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock("@/hooks/security/useReceiptAudit", async (orig) => {
  const real = await orig<typeof import("@/hooks/security/useReceiptAudit")>();
  return {
    ...real,
    useReceiptAudit: (filtro: string) => {
      estado.filtros.push(filtro);
      return estado.retorno;
    },
  };
});

describe("ReceiptAuditPanel", () => {
  it("mostra estado vazio e troca para falhas", () => {
    render(<ReceiptAuditPanel />);
    expect(screen.getByText(/Nenhum comprovante enviado ainda/)).toBeTruthy();
    fireEvent.click(screen.getByText("Somente falhas"));
    expect(estado.filtros[estado.filtros.length - 1]).toBe("falhas");
    expect(
      screen.getByText("Nenhum envio de comprovante falhou."),
    ).toBeTruthy();
  });

  it("mostra erro com botão de tentar de novo", () => {
    estado.retorno.isError = true;
    estado.retorno.error = new Error("sem permissão");
    render(<ReceiptAuditPanel />);
    expect(screen.getByText(/sem permissão/)).toBeTruthy();
    fireEvent.click(screen.getByText("Tentar de novo"));
    expect(estado.retorno.refetch).toHaveBeenCalled();
    estado.retorno.isError = false;
  });

  it("lista as linhas com rótulos em PT-BR", () => {
    estado.retorno.data = [
      {
        id: "1",
        criadoEm: "2026-12-01T10:00:00Z",
        entregaId: "e1",
        numeroEntrega: "ENT-9",
        arquivo: "canhoto.jpg",
        tamanhoBytes: 2048,
        tipoArquivo: "image/jpeg",
        statusUpload: "success",
        statusOcr: "processed",
        falhou: false,
        erro: null,
        usuario: "Ana",
      },
    ];
    render(<ReceiptAuditPanel />);
    expect(screen.getByText("ENT-9")).toBeTruthy();
    expect(screen.getByText("Enviado")).toBeTruthy();
    expect(screen.getByText("OCR concluído")).toBeTruthy();
    expect(screen.getByText("Ana")).toBeTruthy();
  });
});
