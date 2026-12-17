import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

// `feature_flags.ai_predictions_enabled` existia no banco e nenhum codigo a
// lia: cada analise e uma chamada paga de IA e dois paineis a disparam sozinhos
// ao abrir.

const { invokeMock, logTelemetryMock, toastMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  logTelemetryMock: vi.fn(),
  toastMock: {
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: invokeMock } },
}));

vi.mock("sonner", () => ({ toast: toastMock }));

vi.mock("@/hooks/analytics/useTelemetry", () => ({
  useTelemetry: () => ({ logTelemetry: logTelemetryMock }),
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

import { useDelayPrediction } from "./useDelayPrediction";

const RESPOSTA_OK = {
  data: {
    predictions: [
      {
        id: "e1",
        numero: "001",
        tipo: "entrega",
        risco: "critico",
        probabilidade_atraso: 90,
        motivos: [],
        recomendacoes: [],
        horas_estimadas_atraso: 4,
      },
    ],
    summary: {
      total_analisados: 1,
      criticos: 1,
      altos: 1,
      medios: 0,
      baixos: 0,
      taxa_atraso_historica: 10,
    },
    analyzed_at: "2026-12-06T10:00:00Z",
  },
  error: null,
};

describe("useDelayPrediction — flag ai_predictions_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "ai_predictions_enabled", is_enabled: true }];
    invokeMock.mockResolvedValue(RESPOSTA_OK);
  });

  it("com a flag ligada, a análise chama a edge function", async () => {
    const { result } = renderHook(() => useDelayPrediction());
    expect(result.current.previsaoAtiva).toBe(true);
    await act(async () => {
      await result.current.analyzeDelays(true);
    });
    expect(invokeMock).toHaveBeenCalledWith("predict-delays");
    await waitFor(() => expect(result.current.predictions).toHaveLength(1));
    expect(result.current.summary?.criticos).toBe(1);
    expect(logTelemetryMock).toHaveBeenCalled();
  });

  it("com a flag desligada, nenhuma chamada de IA sai", async () => {
    flags.linhas = [{ key: "ai_predictions_enabled", is_enabled: false }];
    const { result } = renderHook(() => useDelayPrediction());
    expect(result.current.previsaoAtiva).toBe(false);
    let retorno: unknown = "nao chamado";
    await act(async () => {
      retorno = await result.current.analyzeDelays(true);
    });
    expect(retorno).toBeNull();
    expect(invokeMock).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(result.current.error).toBe(
        "Previsão de atrasos por IA desativada nas configurações",
      ),
    );
  });

  it("enquanto as flags carregam, nenhuma chamada de IA sai", async () => {
    flags.carregando = true;
    const { result } = renderHook(() => useDelayPrediction());
    await act(async () => {
      await result.current.analyzeDelays(true);
    });
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("o cache local evita uma segunda chamada paga", async () => {
    const { result } = renderHook(() => useDelayPrediction());
    await act(async () => {
      await result.current.analyzeDelays(true);
    });
    await act(async () => {
      await result.current.analyzeDelays(false);
    });
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(result.current.isCached).toBe(true);
  });

  it("erro da edge function vira mensagem, não exceção", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: new Error("Limite de requisições"),
    });
    const { result } = renderHook(() => useDelayPrediction());
    await act(async () => {
      await expect(result.current.analyzeDelays(true)).resolves.toBeNull();
    });
    await waitFor(() =>
      expect(result.current.error).toContain("Limite de requisições"),
    );
    expect(toastMock.error).toHaveBeenCalled();
  });

  it("circuito aberto da IA é reportado ao usuário", async () => {
    invokeMock.mockResolvedValue({ data: { circuitOpen: true }, error: null });
    const { result } = renderHook(() => useDelayPrediction());
    await act(async () => {
      await result.current.analyzeDelays(true);
    });
    await waitFor(() =>
      expect(result.current.error).toContain("Circuit Breaker"),
    );
  });

  it("rótulos e cores de risco cobrem todos os níveis", () => {
    const { result } = renderHook(() => useDelayPrediction());
    const niveis = ["critico", "alto", "medio", "baixo"] as const;
    for (const nivel of niveis) {
      expect(result.current.getRiskLabel(nivel)).toBeTruthy();
      expect(result.current.getRiskColor(nivel)).toBeTruthy();
    }
  });
});
