import { describe, expect, it } from "vitest";
import { interpretarHealth } from "./services-health";

const CORPO_OK = {
  status: "healthy",
  version: "1.0.0-enterprise",
  timestamp: "2026-12-06T14:00:00.000Z",
  total_latency_ms: 142,
  services: {
    database: { status: "healthy", latency_ms: 40 },
    auth: { status: "healthy", latency_ms: 90 },
    storage: { status: "healthy", buckets_count: 3 },
  },
};

describe("interpretarHealth", () => {
  it("lê o corpo de uma resposta saudável", () => {
    const saude = interpretarHealth(CORPO_OK);
    expect(saude.geral).toBe("healthy");
    expect(saude.latenciaTotalMs).toBe(142);
    expect(saude.versao).toBe("1.0.0-enterprise");
    expect(saude.servicos.map((s) => s.nome)).toEqual([
      "Banco de dados",
      "Login (Auth)",
      "Arquivos (Storage)",
    ]);
    expect(saude.servicos[2].detalhe).toBe("3 bucket(s)");
  });

  it("mostra qual serviço caiu quando a function responde 503", () => {
    const saude = interpretarHealth({
      ...CORPO_OK,
      status: "unhealthy",
      services: {
        ...CORPO_OK.services,
        auth: { status: "unhealthy", latency_ms: 5000 },
      },
    });
    expect(saude.geral).toBe("unhealthy");
    const auth = saude.servicos.find((s) => s.nome === "Login (Auth)");
    expect(auth?.estado).toBe("unhealthy");
    expect(auth?.latenciaMs).toBe(5000);
  });

  it("reconhece a falha crítica, que vem sem a lista de serviços", () => {
    const saude = interpretarHealth({
      status: "critical_failure",
      timestamp: "2026-12-06T14:00:00.000Z",
    });
    expect(saude.geral).toBe("critical_failure");
    expect(saude.servicos).toEqual([]);
    expect(saude.latenciaTotalMs).toBeNull();
  });

  it("não quebra com corpo vazio, nulo ou de formato inesperado", () => {
    for (const corpo of [null, undefined, {}, "texto", 42]) {
      const saude = interpretarHealth(corpo);
      expect(saude.geral).toBe("desconhecido");
      expect(saude.servicos).toEqual([]);
      expect(saude.versao).toBeNull();
    }
  });

  it("ignora serviço desconhecido e marca estado inválido como desconhecido", () => {
    const saude = interpretarHealth({
      status: "healthy",
      services: {
        database: { status: "talvez" },
        inventado: { status: "healthy" },
      },
    });
    expect(saude.servicos).toHaveLength(1);
    expect(saude.servicos[0].estado).toBe("desconhecido");
    expect(saude.servicos[0].latenciaMs).toBeNull();
  });
});
