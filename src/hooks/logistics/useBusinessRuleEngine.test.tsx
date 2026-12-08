import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";

// UPDATE de coletas/entregas/ocorrencias é só para admin (RLS): sem permissão o
// PostgREST devolve { error: null, count: 0 } e a regra logava a ação como
// executada. A engine precisa registrar a falha e só dar por feita com count >= 1.

const { fromMock, logTelemetryMock, regrasMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  logTelemetryMock: vi.fn(),
  regrasMock: { rules: [] as unknown[] },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock, functions: { invoke: vi.fn() } },
}));

vi.mock("@/hooks/analytics/useTelemetry", () => ({
  useTelemetry: () => ({ logTelemetry: logTelemetryMock }),
}));

vi.mock("@/hooks/logistics/useBusinessRules", () => ({
  useBusinessRules: () => ({ rules: regrasMock.rules }),
}));

import { useBusinessRuleEngine } from "./useBusinessRuleEngine";

type Resultado = { error: unknown; count: number | null };

function montarBanco(resultado: Resultado) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const update = vi.fn((_valores: unknown, _opcoes?: { count?: string }) => ({
    eq,
  }));
  const insert = vi.fn(() => Promise.resolve({ error: null }));
  fromMock.mockReturnValue({ update, insert });
  return { update, eq, insert };
}

function regra(entityType: string, novoStatus: string) {
  return {
    id: "r1",
    name: "Regra X",
    entity_type: entityType,
    trigger_event: "on_status_change",
    conditions: [],
    actions: [{ type: "change_status", config: { new_status: novoStatus } }],
    is_active: true,
    priority: 1,
  };
}

async function dispararRegra(entityType: string, novoStatus: string) {
  regrasMock.rules = [regra(entityType, novoStatus)];
  const { result } = renderHook(() => useBusinessRuleEngine());
  await result.current.evaluateRules(entityType, "on_status_change", "e1", {});
}

describe("useBusinessRuleEngine change_status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["coleta", "coletas", "em_transito"],
    ["entrega", "entregas", "entregue"],
    ["ocorrencia", "ocorrencias", "resolvida"],
  ])(
    "%s: count 0 (RLS escondeu a linha) registra falha e nao conta como executada",
    async (entidade, tabela, status) => {
      const { update } = montarBanco({ error: null, count: 0 });

      await dispararRegra(entidade, status);

      expect(fromMock).toHaveBeenCalledWith(tabela);
      expect(update.mock.calls[0][1]).toEqual({ count: "exact" });
      expect(logTelemetryMock).toHaveBeenCalledWith(
        expect.objectContaining({
          severity: "error",
          category: "rule_engine_action",
          message: expect.stringContaining("nada foi alterado"),
        }),
      );
    },
  );

  it.each([
    ["coleta", "em_transito"],
    ["entrega", "entregue"],
    ["ocorrencia", "resolvida"],
  ])("%s: count 1 passa sem registrar falha", async (entidade, status) => {
    montarBanco({ error: null, count: 1 });

    await dispararRegra(entidade, status);

    expect(logTelemetryMock).not.toHaveBeenCalled();
  });

  it("propaga o erro do banco em vez de engolir com console.warn", async () => {
    montarBanco({ error: new Error("rls negou"), count: null });

    await dispararRegra("coleta", "em_transito");

    expect(logTelemetryMock).toHaveBeenCalledWith(
      expect.objectContaining({ severity: "error", message: "rls negou" }),
    );
  });
});
