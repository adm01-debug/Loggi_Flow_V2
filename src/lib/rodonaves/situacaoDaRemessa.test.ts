import { describe, expect, it } from "vitest";
import type { UnifiedShipment } from "@/hooks/logistics/useUnifiedTracking";
import { avaliarSituacaoDaRemessa, ROTULO_SITUACAO } from "./situacaoDaRemessa";

const AGORA = new Date("2026-06-15T12:00:00Z");

function envio(over: Partial<UnifiedShipment> = {}): UnifiedShipment {
  return {
    id: "E-1",
    numero: "123",
    tipo: "entrega",
    status: "em_transito",
    statusLabel: "Em Trânsito",
    statusColor: "",
    origem: "SP",
    destino: "RJ",
    transportadora: "Rodonaves",
    transportadoraId: null,
    previsao: null,
    dataEfetiva: null,
    codigoRastreamento: null,
    nfRemessa: null,
    valorFrete: null,
    cliente: null,
    atrasado: false,
    diasAtraso: 0,
    events: [],
    ...over,
  };
}

function evento(status: string, timestamp: string, severity: "info" | "success" | "warning" | "error" = "info") {
  return {
    id: `${status}-${timestamp}`,
    timestamp,
    status,
    statusLabel: status,
    description: status,
    source: "rodonaves" as const,
    severity,
  };
}

describe("avaliarSituacaoDaRemessa (etapa 064)", () => {
  it("status entregue vence a trilha", () => {
    expect(avaliarSituacaoDaRemessa(envio({ status: "entregue" }), AGORA)).toBe("entregue");
  });

  it("sem trilha e sem atraso fica em andamento", () => {
    expect(avaliarSituacaoDaRemessa(envio(), AGORA)).toBe("em_andamento");
  });

  it("sem trilha mas marcado atrasado vira atrasado", () => {
    expect(avaliarSituacaoDaRemessa(envio({ atrasado: true }), AGORA)).toBe("atrasado");
  });

  it("última fase entregue pela trilha classifica como entregue", () => {
    const trilha = [
      evento("coletado", "2026-06-12T10:00:00Z"),
      evento("entregue", "2026-06-13T10:00:00Z", "success"),
    ];
    expect(avaliarSituacaoDaRemessa(envio({ events: trilha }), AGORA)).toBe("entregue");
  });

  it("parado há mais de 48h", () => {
    const trilha = [evento("em_rota", "2026-06-12T10:00:00Z")];
    expect(
      avaliarSituacaoDaRemessa(envio({ events: trilha, previsao: "2026-06-30T00:00:00Z" }), AGORA),
    ).toBe("parado");
  });

  it("evento de erro vira ocorrência", () => {
    const trilha = [
      evento("em_rota", "2026-06-15T10:00:00Z"),
      evento("tentativa", "2026-06-15T11:00:00Z", "warning"),
      evento("avaria", "2026-06-15T11:30:00Z", "error"),
    ];
    expect(avaliarSituacaoDaRemessa(envio({ events: trilha }), AGORA)).toBe("ocorrencia");
  });

  it("evento sem fase mapeada e sem erro é ignorado", () => {
    const trilha = [evento("status_desconhecido", "2026-06-15T11:00:00Z")];
    expect(avaliarSituacaoDaRemessa(envio({ events: trilha }), AGORA)).toBe("em_andamento");
  });

  it("toda situação tem rótulo e classe", () => {
    const situacoes = ["entregue", "em_andamento", "parado", "atrasado", "ocorrencia", "extravio"] as const;
    for (const s of situacoes) {
      expect(ROTULO_SITUACAO[s].rotulo.length).toBeGreaterThan(0);
      expect(ROTULO_SITUACAO[s].classe).toContain("text-");
    }
  });
});
