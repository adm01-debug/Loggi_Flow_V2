import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// `feature_flags.realtime_tracking_enabled` existia no banco e nenhum codigo a
// lia: o interruptor do rastreamento ao vivo nao tinha efeito e cada tela
// aberta mantinha duas assinaturas realtime (ou polling).

const { realtimeMock } = vi.hoisted(() => ({ realtimeMock: vi.fn() }));

const ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-1",
  status: "em_transito",
  endereco_entrega: "Rua A, 1",
  previsao_entrega: "2026-12-01T10:00:00Z",
  data_entrega_efetiva: null,
  data_despacho: "2026-11-30T10:00:00Z",
  codigo_rastreamento: "BR123",
  nf_remessa: "NF-1",
  valor_frete: 100,
  latitude: -23,
  longitude: -46,
  transportadora_id: "t1",
  transportadora: { nome_fantasia: "Transp 1" },
  cliente: { razao_social: "Cliente 1" },
};

const COLETA = {
  id: "c1",
  numero_coleta: "COL-1",
  status: "solicitada",
  endereco_coleta: "Rua B, 2",
  data_prevista_coleta: "2026-12-10T10:00:00Z",
  data_efetiva_coleta: null,
  codigo_rastreamento: null,
  tipo_coleta: "normal",
  transportadora_id: "t1",
  transportadora: { nome_fantasia: "Transp 1" },
  fornecedor: { razao_social: "Fornecedor 1" },
};

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = (tabela: string) => {
    const resultado = {
      data: tabela === "entregas" ? [ENTREGA] : [COLETA],
      error: null,
    };
    const builder: Record<string, unknown> = {
      select: () => builder,
      is: () => builder,
      order: () => builder,
      limit: () => Promise.resolve(resultado),
    };
    return builder;
  };
  return { supabase: { from: (t: string) => criarBuilder(t) } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/data/useRealtime", () => ({
  useRealtime: (opcoes: unknown) => realtimeMock(opcoes),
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

import { useUnifiedTracking } from "./useUnifiedTracking";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useUnifiedTracking(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

function assinaturas() {
  return realtimeMock.mock.calls.map(
    ([o]) => (o as { table: string; enabled?: boolean }).enabled,
  );
}

describe("useUnifiedTracking — flag realtime_tracking_enabled", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    flags.carregando = false;
    flags.linhas = [{ key: "realtime_tracking_enabled", is_enabled: true }];
  });

  it("com a flag ligada, as duas assinaturas ficam ativas", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(2));
    expect(result.current.rastreamentoAoVivoAtivo).toBe(true);
    expect(assinaturas().every((e) => e === true)).toBe(true);
    // Duas assinaturas por render (entregas e coletas); re-render do React
    // repete a chamada, entao o que importa e nenhuma vir com `enabled` falso.
    expect(assinaturas()).toContain(true);
  });

  it("com a flag desligada, nenhuma assinatura fica ativa", async () => {
    flags.linhas = [{ key: "realtime_tracking_enabled", is_enabled: false }];
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(2));
    expect(result.current.rastreamentoAoVivoAtivo).toBe(false);
    expect(assinaturas().every((e) => e === false)).toBe(true);
  });

  it("desligada, o dado continua aparecendo e o refetch manual funciona", async () => {
    flags.linhas = [{ key: "realtime_tracking_enabled", is_enabled: false }];
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(2));
    const entrega = result.current.allShipments.find(
      (s) => s.tipo === "entrega",
    );
    expect(entrega?.numero).toBe("ENT-1");
    expect(entrega?.transportadora).toBe("Transp 1");
    expect(result.current.summary.total).toBe(2);
    await act(async () => {
      result.current.refetch();
    });
    expect(result.current.isError).toBe(false);
  });

  it("enquanto as flags carregam, nada é assinado", () => {
    flags.carregando = true;
    const { result } = montar();
    expect(result.current.rastreamentoAoVivoAtivo).toBe(false);
    expect(assinaturas().every((e) => e === false)).toBe(true);
  });

  it("filtro e busca continuam funcionando com a flag desligada", async () => {
    flags.linhas = [{ key: "realtime_tracking_enabled", is_enabled: false }];
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(2));
    act(() => result.current.setSearchTerm("COL-1"));
    await waitFor(() => expect(result.current.shipments).toHaveLength(1));
    expect(result.current.shipments[0].tipo).toBe("coleta");
    act(() => result.current.setSearchTerm(""));
    act(() => result.current.setFilter("em_transito"));
    await waitFor(() => expect(result.current.shipments).toHaveLength(1));
    expect(result.current.shipments[0].tipo).toBe("entrega");
  });

  it("rótulos e cores de status cobrem os estados usados", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(2));
    for (const status of [
      "em_transito",
      "entregue",
      "solicitada",
      "cancelada",
      "status_inexistente",
    ]) {
      expect(result.current.getStatusLabel(status)).toBeTruthy();
      expect(result.current.getStatusColor(status)).toBeTruthy();
    }
  });
});
