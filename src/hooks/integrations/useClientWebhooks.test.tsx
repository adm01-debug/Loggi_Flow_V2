import { describe, expect, it, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";

// UPDATE/DELETE em client_webhooks exigem admin (ou dono, no update): quando o RLS
// esconde a linha o PostgREST responde sucesso com zero linhas. Sem `count`, a tela
// avisaria "Webhook atualizado/removido!" sem ter gravado nada.

const { fromMock, toastSuccess, toastError } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));
vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: undefined }),
}));

import { useClientWebhooks } from "./useClientWebhooks";
import { renderHookWithQuery } from "@/test/renderWithQuery";

function montarBanco(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const update = vi.fn((_valores: unknown, _opcoes?: { count?: string }) => ({
    eq,
  }));
  const del = vi.fn((_opcoes?: { count?: string }) => ({ eq }));
  fromMock.mockReturnValue({ update, delete: del });
  return { update, del, eq };
}

describe("useClientWebhooks — escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("toggleWebhook com count 1 pede count exact e avisa sucesso", async () => {
    const { update, eq } = montarBanco({ error: null, count: 1 });
    const { result } = renderHookWithQuery(() => useClientWebhooks());

    await act(async () => {
      await result.current.toggleWebhook.mutateAsync({
        id: "w-1",
        active: false,
      });
    });

    expect(fromMock).toHaveBeenCalledWith("client_webhooks");
    expect(update).toHaveBeenCalledWith({ active: false }, { count: "exact" });
    expect(eq).toHaveBeenCalledWith("id", "w-1");
    expect(toastSuccess).toHaveBeenCalledWith("Webhook atualizado!");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("toggleWebhook com count 0 vira erro e não avisa sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    const { result } = renderHookWithQuery(() => useClientWebhooks());

    await act(async () => {
      await result.current.toggleWebhook
        .mutateAsync({ id: "w-1", active: true })
        .catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("Alterar o webhook"),
    );
  });

  it("deleteWebhook com count 1 pede count exact e avisa sucesso", async () => {
    const { del, eq } = montarBanco({ error: null, count: 1 });
    const { result } = renderHookWithQuery(() => useClientWebhooks());

    await act(async () => {
      await result.current.deleteWebhook.mutateAsync("w-1");
    });

    expect(del).toHaveBeenCalledWith({ count: "exact" });
    expect(eq).toHaveBeenCalledWith("id", "w-1");
    expect(toastSuccess).toHaveBeenCalledWith("Webhook removido!");
  });

  it("deleteWebhook com count 0 vira erro e não avisa sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    const { result } = renderHookWithQuery(() => useClientWebhooks());

    await act(async () => {
      await result.current.deleteWebhook
        .mutateAsync("w-1")
        .catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
      expect.stringContaining("Remover o webhook"),
    );
  });

  it("erro do banco continua indo para o toast de erro", async () => {
    montarBanco({ error: new Error("boom") });
    const { result } = renderHookWithQuery(() => useClientWebhooks());

    await act(async () => {
      await result.current.deleteWebhook
        .mutateAsync("w-1")
        .catch(() => undefined);
    });

    expect(toastSuccess).not.toHaveBeenCalled();
    // Etapa 109: o aviso agora diz o que falhou e o que fazer, com o detalhe tecnico no fim.
    expect(toastError).toHaveBeenCalledWith(expect.stringContaining("boom"));
  });
});
