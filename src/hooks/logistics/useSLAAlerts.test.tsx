import { describe, expect, it, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useSLAAlerts } from "./useSLAAlerts";

// O hook existia sem nenhum consumidor: entrega com prazo estourando nao
// gerava aviso nem linha em `notifications`. Agora o Painel de SLA o monta e
// passa as metas do usuario, entao estes testes fixam os dois contratos:
// classificacao pelos limiares recebidos e aviso uma vez por sessao.

const { insertMock } = vi.hoisted(() => ({ insertMock: vi.fn() }));

const horasAFrente = (horas: number) =>
  new Date(Date.parse("2026-12-06T12:00:00Z") + horas * 3600_000).toISOString();

const entregas = [
  {
    id: "e-atrasada",
    numero_entrega: "ENT-1",
    status: "em_transito",
    previsao_entrega: horasAFrente(-5),
    transportadora: { nome_fantasia: "Transp A" },
    cliente: { razao_social: "Cliente A" },
  },
  {
    id: "e-8h",
    numero_entrega: "ENT-2",
    status: "despachado",
    previsao_entrega: horasAFrente(8),
    transportadora: { nome_fantasia: "Transp B" },
    cliente: { razao_social: "Cliente B" },
  },
  {
    id: "e-40h",
    numero_entrega: "ENT-3",
    status: "saiu_entrega",
    previsao_entrega: horasAFrente(40),
    transportadora: { nome_fantasia: "Transp C" },
    cliente: { razao_social: "Cliente C" },
  },
];

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "user-1" } }),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("@/integrations/supabase/client", () => {
  // Cadeia achatada: o encadeamento do supabase-js em literais aninhados
  // deixaria o mock ilegivel.
  const selectChain = {
    is: () => selectChain,
    in: () => selectChain,
    not: () => selectChain,
    order: () => selectChain,
    limit: () => Promise.resolve({ data: entregas, error: null }),
  };
  return {
    supabase: {
      from: (tabela: string) =>
        tabela === "notifications"
          ? { insert: insertMock }
          : { select: () => selectChain },
    },
  };
});

describe("useSLAAlerts", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-12-06T12:00:00Z"));
    insertMock.mockReset();
    insertMock.mockResolvedValue({ error: null });
    sessionStorage.clear();
  });

  it("classifica pelos limiares recebidos e ignora o que esta fora de risco", async () => {
    const { result } = renderHookWithQuery(() =>
      useSLAAlerts({
        criticoHoras: 2,
        altoHoras: 6,
        medioHoras: 10,
        metaOnTimePct: 95,
      }),
    );

    await waitFor(() => expect(result.current.totalAlertas).toBe(2));

    expect(result.current.criticos.map((a) => a.id)).toEqual(["e-atrasada"]);
    // 8h nao cabe mais em "alto" com altoHoras = 6, cai para "medio".
    expect(result.current.altos).toHaveLength(0);
    expect(result.current.medios.map((a) => a.id)).toEqual(["e-8h"]);
    // 40h esta fora de qualquer faixa e nao vira alerta.
    expect(result.current.alerts.map((a) => a.id)).not.toContain("e-40h");
  });

  it("registra notificacao para o critico e nao repete na mesma sessao", async () => {
    const primeiro = renderHookWithQuery(() =>
      useSLAAlerts({
        criticoHoras: 4,
        altoHoras: 12,
        medioHoras: 24,
        metaOnTimePct: 95,
      }),
    );

    await waitFor(() => expect(insertMock).toHaveBeenCalledTimes(1));

    expect(insertMock.mock.calls[0][0]).toMatchObject({
      user_id: "user-1",
      type: "error",
      action_url: "/envios",
      metadata: { entrega_id: "e-atrasada", event: "sla_alert" },
    });
    expect(sessionStorage.getItem("sla-notified")).toContain("e-atrasada");

    primeiro.unmount();
    renderHookWithQuery(() =>
      useSLAAlerts({
        criticoHoras: 4,
        altoHoras: 12,
        medioHoras: 24,
        metaOnTimePct: 95,
      }),
    );

    await waitFor(() =>
      expect(sessionStorage.getItem("sla-notified")).toContain("e-atrasada"),
    );
    expect(insertMock).toHaveBeenCalledTimes(1);
  });
});
