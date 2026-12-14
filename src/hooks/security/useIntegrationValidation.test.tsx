import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const {
  invokeMock,
  selectMock,
  infoMock,
  successMock,
  errorMock,
  warningMock,
} = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  selectMock: vi.fn(),
  infoMock: vi.fn(),
  successMock: vi.fn(),
  errorMock: vi.fn(),
  warningMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: invokeMock },
    from: vi.fn(() => ({
      select: selectMock,
    })),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    info: infoMock,
    success: successMock,
    error: errorMock,
    warning: warningMock,
  },
}));

import { useIntegrationValidation } from "./useIntegrationValidation";

describe("useIntegrationValidation — cartões de Configurações", () => {
  beforeEach(() => {
    invokeMock.mockReset();
    invokeMock.mockResolvedValue({ data: {}, error: null });
    selectMock.mockReset();
    selectMock.mockResolvedValue({ error: null, count: 1 });
    infoMock.mockReset();
    successMock.mockReset();
    errorMock.mockReset();
    warningMock.mockReset();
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

  it("Testar no Supabase faz consulta real e devolve connected", async () => {
    const { result } = renderHook(() => useIntegrationValidation());

    let retorno:
      Awaited<ReturnType<typeof result.current.validateSingle>> | undefined;
    await act(async () => {
      retorno = await result.current.validateSingle("supabase");
    });

    expect(retorno?.status).toBe("connected");
    expect(retorno?.name).toBe("Supabase");
    expect(selectMock).toHaveBeenCalledTimes(1);
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("status do Supabase vem do banco: erro do PostgREST vira status error", async () => {
    selectMock.mockResolvedValue({
      error: { message: "JWT expired" },
      count: null,
    });
    const { result } = renderHook(() => useIntegrationValidation());

    let retorno:
      Awaited<ReturnType<typeof result.current.validateSingle>> | undefined;
    await act(async () => {
      retorno = await result.current.validateSingle("supabase");
    });

    expect(retorno?.status).toBe("error");
    expect(retorno?.message).toBe("JWT expired");
  });

  it("o cartao do Supabase nao nasce 'Conectado' antes de qualquer teste", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    const supabaseCard = result.current.integrations.find(
      (i) => i.name === "Supabase",
    );
    expect(supabaseCard?.status).toBe("unknown");
  });

  it("validateAll tambem confere o Supabase", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateAll();
    });
    expect(selectMock).toHaveBeenCalledTimes(1);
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
