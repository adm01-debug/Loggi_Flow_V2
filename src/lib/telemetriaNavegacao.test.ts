import { describe, expect, it, vi, beforeEach } from "vitest";

const insert = vi.fn((_tabela: string, _payload: unknown) =>
  Promise.resolve({ error: null }),
);

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => ({
      insert: (payload: unknown) => {
        insert(tabela, payload);
        return Promise.resolve({ error: null });
      },
    }),
  },
}));

import { registrarEventoNavegacao } from "./telemetriaNavegacao";

function ultimoEnvio() {
  const chamadas = insert.mock.calls;
  const chamada = chamadas[chamadas.length - 1];
  return { tabela: chamada?.[0], payload: chamada?.[1] } as {
    tabela: string;
    payload: Record<string, unknown>;
  };
}

describe("telemetria de navegacao (etapa 194)", () => {
  beforeEach(() => {
    insert.mockClear();
  });

  it("grava troca de tela em telemetry_logs com a rota", async () => {
    await registrarEventoNavegacao(
      { tipo: "tela", rota: "/coletas", rotulo: "Coletas" },
      "u-1",
    );
    const { tabela, payload } = ultimoEnvio();
    expect(tabela).toBe("telemetry_logs");
    expect(payload.category).toBe("navegacao");
    expect(payload.message).toBe("tela");
    expect(payload.user_id).toBe("u-1");
    expect(payload.metadata).toMatchObject({
      tipo: "tela",
      rota: "/coletas",
      rotulo: "Coletas",
    });
  });

  it("voltar carrega a origem do controle usado", async () => {
    await registrarEventoNavegacao(
      {
        tipo: "voltar",
        rota: "/entregas",
        destino: "/coletas",
        origem: "gesto",
      },
      "u-1",
    );
    const { payload } = ultimoEnvio();
    expect(payload.message).toBe("voltar");
    expect(payload.metadata).toMatchObject({
      tipo: "voltar",
      destino: "/coletas",
      origem: "gesto",
    });
  });

  it("busca carrega termo, quantidade de resultados e escolha", async () => {
    await registrarEventoNavegacao(
      { tipo: "busca", termo: "nota", resultados: 4, escolhido: "/envios" },
      "u-1",
    );
    const { payload } = ultimoEnvio();
    expect(payload.message).toBe("busca");
    expect(payload.metadata).toMatchObject({
      termo: "nota",
      resultados: 4,
      escolhido: "/envios",
    });
  });

  it("menu carrega a rota e o rotulo do item", async () => {
    await registrarEventoNavegacao(
      { tipo: "menu", rota: "/config-frete", rotulo: "Configuração de Frete" },
      "u-1",
    );
    const { payload } = ultimoEnvio();
    expect(payload.message).toBe("menu");
    expect(payload.metadata).toMatchObject({
      rota: "/config-frete",
      rotulo: "Configuração de Frete",
    });
  });

  it("evento sem usuario nao perde o envio: user_id fica vazio", async () => {
    await registrarEventoNavegacao({ tipo: "tela", rota: "/", rotulo: "Dashboard" });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(ultimoEnvio().payload.user_id).toBeUndefined();
  });
});
