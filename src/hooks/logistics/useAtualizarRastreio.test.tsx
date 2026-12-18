import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapa 090: o botao "atualizar agora" precisa dizer o que aconteceu. Resposta
// da edge vira mensagem certa: limite, envio fora da fila, recusa da
// transportadora ou evento novo — nunca "sucesso" sem consulta.

const { invokeMock, toastMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  toastMock: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("sonner", () => ({ toast: toastMock }));

import { useAtualizarRastreio } from "./useAtualizarRastreio";

const ENVIO = "11111111-2222-3333-4444-555555555555";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useAtualizarRastreio(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useAtualizarRastreio", () => {
  beforeEach(() => vi.clearAllMocks());

  it("conta os eventos novos quando a consulta traz trilha", async () => {
    invokeMock.mockResolvedValue({
      data: { ok: true, consultados: 1, atualizados: 1, eventosNovos: 2 },
      error: null,
    });
    const { result } = montar();
    await act(async () => {
      await result.current.atualizarAgora(ENVIO);
    });
    expect(invokeMock).toHaveBeenCalledWith("braspress-sync", {
      body: { envioId: ENVIO },
    });
    expect(toastMock.success).toHaveBeenCalledWith(
      "Rastreio atualizado: 2 evento(s) novo(s).",
    );
  });

  it("avisa o limite em vez de dizer que atualizou", async () => {
    invokeMock.mockResolvedValue({
      data: { ok: false, error: "rate_limited" },
      error: null,
    });
    const { result } = montar();
    await act(async () => {
      await result.current.atualizarAgora(ENVIO);
    });
    expect(toastMock.error).toHaveBeenCalledWith(
      "Muitas atualizações seguidas. Tente de novo em 1 minuto.",
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("envio fora da fila é informação, não erro", async () => {
    invokeMock.mockResolvedValue({
      data: {
        ok: true,
        consultados: 0,
        parados: [
          {
            envioId: ENVIO,
            motivo: "fase_final",
            detalhe: "Envio em fase final (entregue): nao volta a andar.",
          },
        ],
      },
      error: null,
    });
    const { result } = montar();
    await act(async () => {
      await result.current.atualizarAgora(ENVIO);
    });
    expect(toastMock.info).toHaveBeenCalledWith(
      "Envio em fase final (entregue): nao volta a andar.",
    );
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it("recusa da transportadora aparece como erro", async () => {
    invokeMock.mockResolvedValue({
      data: {
        ok: true,
        consultados: 1,
        falhas: [{ envioId: ENVIO, erro: "nf_nao_encontrada" }],
      },
      error: null,
    });
    const { result } = montar();
    await act(async () => {
      await result.current.atualizarAgora(ENVIO);
    });
    expect(toastMock.error).toHaveBeenCalledWith(
      "A transportadora recusou a consulta: nf_nao_encontrada",
    );
  });

  it("erro de rede não passa por sucesso", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: new Error("Failed to fetch"),
    });
    const { result } = montar();
    await act(async () => {
      await result.current.atualizarAgora(ENVIO);
    });
    expect(toastMock.error).toHaveBeenCalledWith(
      "Falha ao atualizar o rastreio: Failed to fetch",
    );
    expect(result.current.envioEmAtualizacao).toBeNull();
  });
});
