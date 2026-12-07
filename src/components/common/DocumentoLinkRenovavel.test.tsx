import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const assinada = vi.fn();
vi.mock("@/services/api/storageService", () => ({
  getSignedDocumentUrl: (...args: unknown[]) => assinada(...args),
}));
const erro = vi.fn();
const sucesso = vi.fn();
vi.mock("sonner", () => ({ toast: { error: erro, success: sucesso } }));

const { DocumentoLinkRenovavel } =
  await import("@/components/common/DocumentoLinkRenovavel");

function urlCom(expSeg: number): string {
  const payload = btoa(JSON.stringify({ exp: expSeg }))
    .replaceAll("=", "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `https://x.supabase.co/storage/v1/object/sign/documents/entregas/1/a.pdf?token=h.${payload}.s`;
}
const agoraSeg = () => Math.floor(Date.now() / 1000);
const EXPIRADA = () => urlCom(agoraSeg() - 3600);
const VALIDA = () => urlCom(agoraSeg() + 3600 * 24);

beforeEach(() => {
  vi.clearAllMocks();
  assinada.mockResolvedValue("https://novo/link");
  vi.spyOn(window, "open").mockImplementation(() => null);
});

describe("DocumentoLinkRenovavel", () => {
  it("link válido abre direto, sem renovar", () => {
    const onRenovada = vi.fn();
    render(<DocumentoLinkRenovavel url={VALIDA()} onRenovada={onRenovada} />);
    fireEvent.click(screen.getByText("Ver documento"));
    expect(assinada).not.toHaveBeenCalled();
    expect(screen.queryByText(/Link expirado/)).toBeNull();
  });

  it("link expirado: avisa, renova ao abrir, grava e abre o novo", async () => {
    const onRenovada = vi.fn().mockResolvedValue(undefined);
    render(<DocumentoLinkRenovavel url={EXPIRADA()} onRenovada={onRenovada} />);
    expect(screen.getByText(/Link expirado/)).toBeTruthy();

    fireEvent.click(screen.getByText("Ver documento"));

    await waitFor(() =>
      expect(onRenovada).toHaveBeenCalledWith("https://novo/link"),
    );
    expect(assinada).toHaveBeenCalledWith(
      "entregas/1/a.pdf",
      60 * 60 * 24 * 365,
    );
    expect(window.open).toHaveBeenCalledWith(
      "https://novo/link",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("botão Renovar link regenera mesmo com link ainda válido", async () => {
    const onRenovada = vi.fn();
    render(<DocumentoLinkRenovavel url={VALIDA()} onRenovada={onRenovada} />);
    fireEvent.click(screen.getByRole("button", { name: /Renovar link/ }));
    await waitFor(() =>
      expect(onRenovada).toHaveBeenCalledWith("https://novo/link"),
    );
    expect(sucesso).toHaveBeenCalledWith("Link renovado.");
    expect(window.open).not.toHaveBeenCalled();
  });

  it("falha ao gerar a URL mostra o erro e não abre nada", async () => {
    assinada.mockResolvedValue(null);
    const onRenovada = vi.fn();
    render(<DocumentoLinkRenovavel url={EXPIRADA()} onRenovada={onRenovada} />);
    fireEvent.click(screen.getByText("Ver documento"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(onRenovada).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
  });

  it("falha ao gravar o registro avisa e não abre o link", async () => {
    const onRenovada = vi.fn().mockRejectedValue(new Error("sem permissão"));
    render(<DocumentoLinkRenovavel url={EXPIRADA()} onRenovada={onRenovada} />);
    fireEvent.click(screen.getByText("Ver documento"));
    await waitFor(() => expect(erro).toHaveBeenCalledWith("sem permissão"));
    expect(window.open).not.toHaveBeenCalled();
  });
});
