import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  getStatusColor,
  getStatusLabel,
  useIntegrationValidation,
  type IntegrationStatus,
} from "./useIntegrationValidation";

const m = vi.hoisted(() => ({
  invoke: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  select: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: m.invoke },
    from: () => ({ select: m.select }),
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: m.success,
    error: m.error,
    info: m.info,
    warning: m.warning,
  },
}));

const ok = { data: { coordinates: { lat: 1, lng: 2 } }, error: null };

/** Resposta por funcao edge; o que nao for citado responde com sucesso. */
function respostas(over: Record<string, unknown> = {}) {
  m.invoke.mockImplementation((fn: string) => {
    const r = over[fn];
    if (r instanceof Error) return Promise.reject(r);
    return Promise.resolve(r ?? ok);
  });
}

describe("useIntegrationValidation — validateAll", () => {
  beforeEach(() => {
    Object.values(m).forEach((f) => f.mockReset());
    m.select.mockResolvedValue({ error: null });
    respostas();
  });

  it("estado inicial lista as 6 integracoes, Supabase ainda sem medicao", () => {
    const { result } = renderHook(() => useIntegrationValidation());
    expect(result.current.integrations.map((i) => i.name)).toEqual([
      "Supabase",
      "Lalamove",
      "Mapa",
      "Bitrix24",
      "Rodonaves",
      "Melhor Envio",
    ]);
    expect(
      result.current.integrations
        .filter((i) => i.name !== "Supabase")
        .every((i) => i.status === "not_configured"),
    ).toBe(true);
    expect(
      result.current.integrations.find((i) => i.name === "Supabase")?.status,
    ).toBe("unknown");
    expect(result.current.isValidating).toBe(false);
  });

  it("tudo ok: chama cada edge function com o corpo certo e avisa sucesso", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateAll();
    });

    expect(m.invoke).toHaveBeenCalledWith("lalamove-tracking", {
      body: { action: "test" },
    });
    expect(m.invoke).toHaveBeenCalledWith("geocode-address", {
      body: { address: "Avenida Paulista, 1000, São Paulo, SP" },
    });
    expect(m.invoke).toHaveBeenCalledWith("bitrix24-integration", {
      body: { action: "test-connection" },
    });
    expect(m.invoke).toHaveBeenCalledWith("rodonaves-api", {
      body: { action: "cubage-factor", cnpjRemetente: "test" },
    });
    expect(m.invoke).toHaveBeenCalledWith("melhor-envio-api", {
      body: { action: "infoUsuario" },
    });
    expect(
      result.current.integrations.every((i) => i.status === "connected"),
    ).toBe(true);
    expect(m.select).toHaveBeenCalledTimes(1);
    expect(result.current.integrations[0].lastCheck).toBeInstanceOf(Date);
    expect(m.success).toHaveBeenCalledWith("6 integração(ões) conectada(s)");
    expect(m.warning).not.toHaveBeenCalled();
    expect(result.current.isValidating).toBe(false);
  });

  it("erros de cada integracao viram status error com a mensagem e um aviso agregado", async () => {
    respostas({
      "lalamove-tracking": { data: null, error: { message: "401" } },
      "geocode-address": { data: null, error: { message: "sem chave" } },
      "bitrix24-integration": { data: null, error: { message: "webhook" } },
      "rodonaves-api": { data: null, error: { message: "timeout" } },
      "melhor-envio-api": { data: null, error: { message: "token" } },
    });
    const { result } = renderHook(() => useIntegrationValidation());
    let retorno: IntegrationStatus[] | undefined;
    await act(async () => {
      retorno = await result.current.validateAll();
    });

    expect(retorno?.map((r) => [r.name, r.status, r.message])).toEqual([
      ["Supabase", "connected", "Backend respondeu a consulta de verificacao"],
      ["Lalamove", "error", "401"],
      ["Mapa", "error", "sem chave"],
      ["Bitrix24", "error", "webhook"],
      ["Rodonaves", "error", "timeout"],
      ["Melhor Envio", "error", "token"],
    ]);
    expect(result.current.integrations).toEqual(retorno);
    expect(m.warning).toHaveBeenCalledWith("5 integração(ões) com erro");
    expect(m.success).not.toHaveBeenCalled();
  });

  it("excecao lancada pela chamada vira status error com a mensagem", async () => {
    respostas({
      "lalamove-tracking": new Error("rede caiu"),
      "geocode-address": new Error("dns"),
      "bitrix24-integration": new Error("tls"),
      "rodonaves-api": new Error("reset"),
      "melhor-envio-api": new Error("502"),
    });
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateAll();
    });
    expect(result.current.integrations.map((i) => i.message)).toEqual([
      "Backend respondeu a consulta de verificacao",
      "rede caiu",
      "dns",
      "tls",
      "reset",
      "502",
    ]);
    expect(m.warning).toHaveBeenCalledWith("5 integração(ões) com erro");
  });

  it("circuit breaker aberto no Lalamove e tratado como erro", async () => {
    respostas({
      "lalamove-tracking": { data: { circuitOpen: true }, error: null },
    });
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateAll();
    });
    const lalamove = result.current.integrations.find(
      (i) => i.name === "Lalamove",
    )!;
    expect(lalamove.status).toBe("error");
    expect(lalamove.message).toContain("Circuit Breaker Ativo");
    expect(m.warning).toHaveBeenCalledWith("1 integração(ões) com erro");
  });

  it("geocodificacao sem coordenadas deixa o Mapa em erro", async () => {
    respostas({ "geocode-address": { data: {}, error: null } });
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateAll();
    });
    const mapa = result.current.integrations.find((i) => i.name === "Mapa")!;
    expect(mapa.status).toBe("error");
    expect(mapa.message).toBe("Geocodificação sem resultado");
    expect(
      result.current.integrations.filter((i) => i.status === "connected"),
    ).toHaveLength(5);
  });

  it("isValidating fica true durante a validacao", async () => {
    const liberar: Array<(v: unknown) => void> = [];
    m.invoke.mockImplementation(
      () => new Promise((resolve) => liberar.push(resolve)),
    );
    const { result } = renderHook(() => useIntegrationValidation());
    let promessa: Promise<unknown> | undefined;
    act(() => {
      promessa = result.current.validateAll();
    });
    expect(result.current.isValidating).toBe(true);

    respostas();
    await act(async () => {
      liberar.forEach((r) => r(ok));
      await promessa;
    });
    expect(result.current.isValidating).toBe(false);
  });
});

describe("useIntegrationValidation — validateSingle", () => {
  beforeEach(() => {
    Object.values(m).forEach((f) => f.mockReset());
    m.select.mockResolvedValue({ error: null });
    respostas();
  });

  it.each([
    ["Lalamove", "lalamove", "lalamove-tracking"],
    ["Mapa", "mapa", "geocode-address"],
    ["Bitrix24", "bitrix24", "bitrix24-integration"],
    ["Rodonaves", "rodonaves", "rodonaves-api"],
    ["Melhor Envio", "Melhor Envio", "melhor-envio-api"],
  ])("%s ('%s') chama %s e atualiza so o seu cartao", async (nome, id, fn) => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateSingle(id);
    });
    expect(m.invoke).toHaveBeenCalledTimes(1);
    expect(m.invoke.mock.calls[0][0]).toBe(fn);
    const conectados = result.current.integrations.filter(
      (i) => i.status === "connected",
    );
    expect(conectados.map((i) => i.name)).toEqual([nome]);
    expect(m.success).toHaveBeenCalledWith(`${nome} conectado com sucesso!`);
  });

  it("id 'melhorenvio' chama a edge function certa e avisa sucesso", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateSingle("melhorenvio");
    });
    expect(m.invoke).toHaveBeenCalledTimes(1);
    expect(m.invoke.mock.calls[0][0]).toBe("melhor-envio-api");
    expect(m.success).toHaveBeenCalledWith(
      "Melhor Envio conectado com sucesso!",
    );
  });

  it("falha mostra toast de erro com a mensagem e marca o cartao", async () => {
    respostas({ "rodonaves-api": { data: null, error: { message: "403" } } });
    const { result } = renderHook(() => useIntegrationValidation());
    let retorno: IntegrationStatus | undefined;
    await act(async () => {
      retorno = await result.current.validateSingle("rodonaves");
    });
    expect(retorno).toMatchObject({
      name: "Rodonaves",
      status: "error",
      message: "403",
    });
    expect(m.error).toHaveBeenCalledWith("Erro ao conectar Rodonaves: 403");
    expect(m.success).not.toHaveBeenCalled();
    expect(
      result.current.integrations.find((i) => i.name === "Rodonaves")?.status,
    ).toBe("error");
  });

  it("supabase e medido por consulta real ao banco, sem chamar edge function", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateSingle("supabase");
    });
    expect(m.invoke).not.toHaveBeenCalled();
    expect(m.select).toHaveBeenCalledTimes(1);
    expect(m.success).toHaveBeenCalledWith("Supabase conectado com sucesso!");
    expect(
      result.current.integrations.find((i) => i.name === "Supabase")?.status,
    ).toBe("connected");
  });

  it("supabase fica em erro quando o banco recusa a consulta", async () => {
    m.select.mockResolvedValue({ error: { message: "permission denied" } });
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await result.current.validateSingle("supabase");
    });
    expect(m.error).toHaveBeenCalledWith(
      "Erro ao conectar Supabase: permission denied",
    );
    expect(
      result.current.integrations.find((i) => i.name === "Supabase")?.status,
    ).toBe("error");
  });

  it("integracao desconhecida rejeita e desliga isValidating", async () => {
    const { result } = renderHook(() => useIntegrationValidation());
    await act(async () => {
      await expect(result.current.validateSingle("zapier")).rejects.toThrow(
        "Unknown integration: zapier",
      );
    });
    expect(result.current.isValidating).toBe(false);
    expect(m.invoke).not.toHaveBeenCalled();
  });
});

describe("getStatusColor / getStatusLabel", () => {
  it.each([
    ["connected", "bg-success", "Conectado"],
    ["configured", "bg-info", "Configurado"],
    ["error", "bg-destructive", "Erro"],
    ["not_configured", "bg-muted", "Não configurado"],
    ["unknown", "bg-muted", "Não configurado"],
  ] as const)("%s -> %s / %s", (status, cor, rotulo) => {
    expect(getStatusColor(status)).toBe(cor);
    expect(getStatusLabel(status)).toBe(rotulo);
  });
});
