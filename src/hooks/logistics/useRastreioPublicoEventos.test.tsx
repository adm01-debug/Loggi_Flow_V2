import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapa 088: a trilha pública não pode derrubar a página. Enquanto a migration
// do RPC não for aplicada, a chamada falha — e a tela tem que continuar
// mostrando o estado da entrega, só sem a seção de histórico da transportadora.

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: rpcMock },
}));

import { useRastreioPublicoEventos } from "./useRastreioPublicoEventos";

function montar(codigo: string | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useRastreioPublicoEventos(codigo), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useRastreioPublicoEventos", () => {
  beforeEach(() => vi.clearAllMocks());

  it("devolve a trilha que o RPC entrega", async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          ocorrido_em: "2026-12-05T12:00:00Z",
          fase: "em_rota",
          descricao: "Saiu para entrega",
        },
      ],
      error: null,
    });
    const { result } = montar("NF-1");
    await waitFor(() => expect(result.current.eventos).toHaveLength(1));
    expect(rpcMock).toHaveBeenCalledWith("get_public_tracking_events", {
      p_code: "NF-1",
    });
    expect(result.current.eventos[0].descricao).toBe("Saiu para entrega");
  });

  it("RPC ausente (migration não aplicada) não quebra: trilha vazia", async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        message: "function public.get_public_tracking_events does not exist",
      },
    });
    const { result } = montar("NF-1");
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.eventos).toEqual([]);
  });

  it("sem código não chama o banco", () => {
    montar(null);
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
