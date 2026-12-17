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
        destacarErro: false,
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

  it("upload ok com OCR não executado: sem destaque de erro e com status de OCR", () => {
    estado.retorno.data = [
      {
        id: "2",
        criadoEm: "2026-12-01T10:00:00Z",
        entregaId: "e1",
        numeroEntrega: "ENT-9",
        arquivo: "canhoto.jpg",
        tamanhoBytes: 2048,
        tipoArquivo: "image/jpeg",
        statusUpload: "success",
        statusOcr: "not_implemented",
        falhou: false,
        destacarErro: false,
        erro: "OCR automático não implementado nesta function.",
        usuario: "Ana",
      },
    ];
    render(<ReceiptAuditPanel />);
    expect(screen.getByText("OCR não executado")).toBeTruthy();
    expect(screen.getByText("Enviado").className).not.toContain("destructive");
    expect(screen.queryByText(/não implementado nesta function/)).toBeNull();
  });

  it("upload falhou: badge destrutivo e mensagem de erro visível", () => {
    estado.retorno.data = [
      {
        id: "3",
        criadoEm: "2026-12-01T10:00:00Z",
        entregaId: "e1",
        numeroEntrega: "ENT-9",
        arquivo: "canhoto.jpg",
        tamanhoBytes: 2048,
        tipoArquivo: "image/jpeg",
        statusUpload: "failed",
        statusOcr: null,
        falhou: true,
        destacarErro: true,
        erro: "bucket indisponível",
        usuario: "Ana",
      },
    ];
    render(<ReceiptAuditPanel />);
    expect(screen.getByText("Falhou").className).toContain("destructive");
    expect(screen.getByText("bucket indisponível")).toBeTruthy();
  });
});
