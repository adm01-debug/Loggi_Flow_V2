import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const { invokeMock, infoMock, successMock, errorMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  infoMock: vi.fn(),
  successMock: vi.fn(),
  errorMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("sonner", () => ({
  toast: { info: infoMock, success: successMock, error: errorMock },
}));

import { useIntegrationValidation } from "./useIntegrationValidation";

describe("useIntegrationValidation — cartão n8n (ficha 01-06)", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({ data: {}, error: null });
    infoMock.mockReset();
    successMock.mockReset();
    errorMock.mockReset();
  });

  it("Testar no n8n devolve not_configured em vez de estourar Unknown integration", async () => {
    const { result } = renderHook(() => useIntegrationValidation());

    let retorno:
      Awaited<ReturnType<typeof result.current.validateSingle>> | undefined;
    await act(async () => {
      retorno = await result.current.validateSingle("n8n");
    });

    expect(retorno?.status).toBe("not_configured");
    expect(retorno?.name).toBe("n8n");
    expect(infoMock).toHaveBeenCalledWith(expect.stringContaining("n8n"));
    expect(errorMock).not.toHaveBeenCalled();
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("n8n nasce no estado inicial para a tela conseguir refletir o status", () => {
    const { result } = renderHook(() => useIntegrationValidation());
    const n8n = result.current.integrations.find((i) => i.name === "n8n");
    expect(n8n?.status).toBe("not_configured");
  });

  it("Testar no Supabase devolve connected em vez de estourar Unknown integration", async () => {
    const { result } = renderHook(() => useIntegrationValidation());

    let retorno:
      Awaited<ReturnType<typeof result.current.validateSingle>> | undefined;
    await act(async () => {
      retorno = await result.current.validateSingle("supabase");
    });

    expect(retorno?.status).toBe("connected");
    expect(retorno?.name).toBe("Supabase");
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("todo id usado nos cartoes de Configuracoes tem case no switch", async () => {
    const idsDosCartoes = [
      "supabase",
      "bitrix24",
      "lalamove",
      "n8n",
      "rodonaves",
      "melhorenvio",
    ];

    for (const id of idsDosCartoes) {
      const { result } = renderHook(() => useIntegrationValidation());
      let retorno:
        Awaited<ReturnType<typeof result.current.validateSingle>> | undefined;
      await act(async () => {
        retorno = await result.current.validateSingle(id);
      });
      expect(retorno, `id sem case no switch: ${id}`).toBeDefined();
    }
  });

  it("integração desconhecida continua falhando (o fix não engoliu o default)", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await expect(result.current.validateSingle("inexistente")).rejects.toThrow(
      "Unknown integration",
    );
  });
});
