import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

// `feature_flags.realtime-tracking-lalamove` existe no banco desde 2026-05-13 e
// nenhum codigo a lia: o interruptor nao tinha efeito e o rastreio seguia
// consultando a Lalamove a cada 10 s por tela aberta.

const { invokeMock, insertMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  insertMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = () => {
    const resultado = { data: [], error: null };
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      order: () => Promise.resolve(resultado),
      insert: insertMock,
    };
    return builder;
  };
  return {
    supabase: {
      from: () => criarBuilder(),
      functions: { invoke: invokeMock },
    },
  };
});

const { erroMock } = vi.hoisted(() => ({ erroMock: vi.fn() }));
vi.mock("sonner", () => ({
  toast: {
    error: erroMock,
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

const flags = vi.hoisted(() => ({
  linhas: [] as Array<{ key: string; is_enabled: boolean }>,
  carregando: false,
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({
    flags: flags.linhas,
    isLoading: flags.carregando,
  }),
}));

import { useLalamoveTracking } from "./useLalamoveTracking";

describe("useLalamoveTracking — flag realtime-tracking-lalamove", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: true }];
    invokeMock.mockResolvedValue({ data: { data: {} }, error: null });
    insertMock.mockResolvedValue({ error: null });
  });

  it("com a flag ligada, o rastreio consulta a Lalamove", async () => {
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    expect(invokeMock.mock.calls[0][0]).toBe("lalamove-tracking");
    expect(invokeMock.mock.calls[0][1]).toMatchObject({
      body: { action: "getOrderDetails", orderId: "ORD-1" },
    });
  });

  it("com a flag desligada, o rastreio conta como inativo", () => {
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    expect(result.current.rastreioAtivo).toBe(false);
  });

  it("com a flag desligada, nenhuma consulta sai e nada é gravado", async () => {
    flags.linhas = [{ key: "realtime-tracking-lalamove", is_enabled: false }];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await result.current.refetchDriverLocation();
    expect(invokeMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
    expect(erroMock).toHaveBeenCalledWith(
      "Rastreamento Lalamove desativado nas configurações",
    );
  });

  it("enquanto as flags carregam, nenhuma consulta sai", async () => {
    flags.carregando = true;
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    await result.current.startTracking();
    await result.current.refetchDriverLocation();
    expect(invokeMock).not.toHaveBeenCalled();
    expect(erroMock).not.toHaveBeenCalled();
  });

  it("flag ausente não desliga o rastreio", () => {
    flags.linhas = [];
    const { result } = renderHook(() => useLalamoveTracking("ORD-1"));
    expect(result.current.rastreioAtivo).toBe(true);
  });
});
