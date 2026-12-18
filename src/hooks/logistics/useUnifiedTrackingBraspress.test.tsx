import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Etapa 087 do plano Braspress: `envios_transportadora`/`eventos_rastreio`
// (onde o braspress-sync grava fase, previsao e timeline) nunca alimentavam o
// hub de rastreamento — o trabalho da Fase 5 ficava invisivel nesta tela.

const { dados } = vi.hoisted(() => {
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
    latitude: null,
    longitude: null,
    transportadora_id: "t1",
    transportadora: { nome_fantasia: "Braspress" },
    cliente: { razao_social: "Cliente 1" },
  };

  const ENVIO_VIGENTE = {
    id: "env1",
    entrega_id: "e1",
    status_normalizado: "em_rota",
    ultimo_evento_em: "2026-12-05T12:00:00Z",
    ultimo_evento_descricao: "Saiu para entrega",
    prazo_previsto: "2026-12-06T18:00:00Z",
    created_at: "2026-12-05T12:00:00Z",
  };

  const EVENTO = {
    id: "ev1",
    envio_id: "env1",
    ocorrido_em: "2026-12-05T12:00:00Z",
    descricao: "Saiu para entrega",
    fase: "em_rota",
    fonte: "braspress-sync",
  };

  return {
    dados: {
      entregas: [ENTREGA],
      coletas: [],
      audit_logs: [],
      envios_transportadora: [ENVIO_VIGENTE],
      eventos_rastreio: [EVENTO],
    } as Record<string, unknown[]>,
  };
});

vi.mock("@/integrations/supabase/client", () => {
  const criarBuilder = (tabela: string) => {
    // PostgrestFilterBuilder de verdade e "thenable" em qualquer ponto da
    // cadeia: cada metodo devolve o proprio builder, e `then` resolve com o
    // resultado — assim a ordem dos metodos encadeados nao importa ao mock.
    const builder: Record<string, unknown> = {
      select: () => builder,
      eq: () => builder,
      in: () => builder,
      is: () => builder,
      contains: () => builder,
      order: () => builder,
      limit: () => builder,
      then: (resolve: (v: { data: unknown[]; error: null }) => void) =>
        resolve({ data: dados[tabela] ?? [], error: null }),
    };
    return builder;
  };
  return { supabase: { from: (t: string) => criarBuilder(t) } };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));

vi.mock("@/hooks/data/useRealtime", () => ({
  useRealtime: () => undefined,
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false }),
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

describe("useUnifiedTracking — envio da transportadora (etapa 087 Braspress)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("o status/previsao do envio vigente vence o status bruto de entregas", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(1));
    const [envio] = result.current.allShipments;
    expect(envio.status).toBe("em_rota");
    // "em_rota" ja existia como status legado (despacho interno); o rotulo
    // historico prevalece, e a fase canonica so acrescenta as que faltavam.
    expect(envio.statusLabel).toBe("Em Rota");
    expect(envio.previsao).toBe("2026-12-06T18:00:00Z");
  });

  it("a timeline do eventos_rastreio aparece nos eventos do envio", async () => {
    const { result } = montar();
    await waitFor(() => expect(result.current.allShipments).toHaveLength(1));
    const [envio] = result.current.allShipments;
    expect(envio.events).toHaveLength(1);
    expect(envio.events[0]).toMatchObject({
      source: "braspress",
      description: "Saiu para entrega",
    });
  });

  it("fase canonica sem entrada legada em STATUS_LABELS ainda resolve rotulo", () => {
    const { result } = montar();
    for (const fase of [
      "cotado",
      "coleta_agendada",
      "transferencia",
      "distribuicao",
      "no_destino",
      "ocorrencia",
      "extraviado",
    ]) {
      expect(result.current.getStatusLabel(fase)).not.toBe(fase);
      expect(result.current.getStatusColor(fase)).toContain("hsl(var(--");
    }
  });
});
