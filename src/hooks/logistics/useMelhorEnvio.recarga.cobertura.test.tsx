import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";

const mocks = vi.hoisted(() => {
  // o store do Melhor Envio le o sessionStorage ao carregar o modulo
  window.sessionStorage.setItem("me-available", "true");
  return {
    invoke: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    flags: { flags: [] as unknown[], isLoading: false },
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => mocks.flags,
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { useMelhorEnvio } from "@/hooks/logistics/useMelhorEnvio";
import { setMeAvailable } from "@/hooks/logistics/melhorEnvioStore";

function chamadasDe(acao: string) {
  return mocks.invoke.mock.calls.filter((c) => c[1].body.action === acao);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.flags = { flags: [], isLoading: false };
  setMeAvailable(true);
  mocks.invoke.mockImplementation(
    async (_fn: string, opcoes: { body: { action: string } }) => ({
      data: { ok: true, action: opcoes.body.action },
      error: null,
    }),
  );
});

describe("useMelhorEnvio recarga e erro de transporte", () => {
  it("comprar fretes recarrega carrinho e etiquetas", async () => {
    const { result } = renderHookWithQuery(() => useMelhorEnvio());
    await waitFor(() =>
      expect(result.current.listarEtiquetas.isSuccess).toBe(true),
    );
    await waitFor(() =>
      expect(result.current.listarCarrinho.isSuccess).toBe(true),
    );
    expect(chamadasDe("listarCarrinho")).toHaveLength(1);
    expect(chamadasDe("listarEtiquetas")).toHaveLength(1);

    await act(async () => {
      await result.current.comprarFretes.mutateAsync({ orders: ["o1"], valor: 10 });
    });

    await waitFor(() => expect(chamadasDe("listarCarrinho")).toHaveLength(2));
    await waitFor(() => expect(chamadasDe("listarEtiquetas")).toHaveLength(2));
  });

  it("erro de transporte da edge function chega na consulta com a mensagem", async () => {
    const { result } = renderHookWithQuery(() => useMelhorEnvio());
    await waitFor(() =>
      expect(result.current.infoUsuario.isSuccess).toBe(true),
    );
    mocks.invoke.mockResolvedValue({
      data: null,
      error: { message: "502 bad gateway" },
    });

    let resposta: Awaited<
      ReturnType<typeof result.current.infoUsuario.refetch>
    >;
    await act(async () => {
      resposta = await result.current.infoUsuario.refetch();
    });

    expect(resposta!.error?.message).toBe("502 bad gateway");
  });
});
