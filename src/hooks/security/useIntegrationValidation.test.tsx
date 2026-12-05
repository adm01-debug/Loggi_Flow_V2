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

describe("useIntegrationValidation — cartões de Configurações", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({ data: {}, error: null });
    infoMock.mockReset();
    successMock.mockReset();
    errorMock.mockReset();
  });

  it("n8n saiu do hook junto com o cartão (ficha 01-06 encerrada)", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    expect(result.current.integrations.some((i) => i.name === "n8n")).toBe(
      false,
    );
    await expect(result.current.validateSingle("n8n")).rejects.toThrow(
      "Unknown integration",
    );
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
