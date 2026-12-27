import { afterEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));

const { invokeEdge, EdgeContractError, erroDeCorpo, ehErroDeContrato } =
  await import("@/lib/edgeClient");

function respostaErro(
  corpo: unknown,
  status = 422,
  headers: Record<string, string> = {},
) {
  return {
    data: null,
    error: {
      message: "Edge Function returned a non-2xx status code",
      context: new Response(JSON.stringify(corpo), {
        status,
        headers: { "Content-Type": "application/json", ...headers },
      }),
    },
  };
}

afterEach(() => {
  invoke.mockReset();
});

describe("invokeEdge", () => {
  it("devolve o corpo cru quando a edge responde sem envelope", async () => {
    invoke.mockResolvedValue({
      data: { success: true, reports: [1, 2] },
      error: null,
    });
    await expect(
      invokeEdge("scheduled-reports", { action: "list" }),
    ).resolves.toEqual({
      success: true,
      reports: [1, 2],
    });
  });

  it("desembrulha o envelope de contrato { data, version, requestId }", async () => {
    invoke.mockResolvedValue({
      data: { data: { id: "abc" }, version: "v1", requestId: "r-1" },
      error: null,
    });
    await expect(invokeEdge("carrier-gateway")).resolves.toEqual({ id: "abc" });
  });

  it("em GET nao manda corpo (o fetch recusa GET com body)", async () => {
    invoke.mockResolvedValue({ data: { status: "ok" }, error: null });
    await invokeEdge("health-check", undefined, { method: "GET" });
    expect(invoke).toHaveBeenCalledWith("health-check", { method: "GET" });
  });

  it("traduz o 422 de contrato em error tipado com fields e requestId", async () => {
    invoke.mockResolvedValue(
      respostaErro(
        {
          code: "VALIDATION_FAILED",
          message: "Dados invalidos",
          fields: [
            {
              path: "cep",
              code: "too_small",
              message: "CEP deve ter 8 digitos",
            },
          ],
          version: "v1",
          requestId: "r-2",
        },
        422,
        { "x-request-id": "r-2" },
      ),
    );
    const erro = (await invokeEdge("send-cotacao-email").catch(
      (e) => e,
    )) as InstanceType<typeof EdgeContractError>;
    expect(erro).toBeInstanceOf(EdgeContractError);
    expect(erro.code).toBe("VALIDATION_FAILED");
    expect(erro.status).toBe(422);
    expect(erro.requestId).toBe("r-2");
    expect(erro.fields).toEqual([
      { path: "cep", code: "too_small", message: "CEP deve ter 8 digitos" },
    ]);
    expect(erro.resumo).toContain("cep: CEP deve ter 8 digitos");
  });

  it("aceita o erro legado { error, field, message } das edges sem withContract", async () => {
    invoke.mockResolvedValue(
      respostaErro(
        {
          error: "Campo obrigatorio",
          field: "to",
          message: "Informe o destinatario",
        },
        400,
      ),
    );
    const erro = (await invokeEdge("send-cotacao-email").catch(
      (e) => e,
    )) as InstanceType<typeof EdgeContractError>;
    expect(erro.message).toBe("Informe o destinatario");
    expect(erro.fields).toEqual([
      { path: "to", code: "invalid", message: "Informe o destinatario" },
    ]);
  });

  it("respeita o status e o Retry-After do limite de taxa", async () => {
    invoke.mockResolvedValue(
      respostaErro({ code: "RATE_LIMITED", message: "Espere" }, 429, {
        "retry-after": "30",
      }),
    );
    const erro = (await invokeEdge("check-rate-limit").catch(
      (e) => e,
    )) as InstanceType<typeof EdgeContractError>;
    expect(erro.code).toBe("RATE_LIMITED");
    expect(erro.retryAfter).toBe(30);
  });

  it("valida a entrada antes de chamar a edge", async () => {
    const entrada = {
      safeParse: () => ({
        success: false as const,
        error: {
          issues: [
            {
              path: ["to"],
              message: "E-mail invalido",
              code: "invalid_string",
            },
          ],
        },
      }),
    };
    const erro = (await invokeEdge("send-cotacao-email", {}, { entrada }).catch(
      (e) => e,
    )) as InstanceType<typeof EdgeContractError>;
    expect(invoke).not.toHaveBeenCalled();
    expect(erro.code).toBe("VALIDATION_FAILED");
    expect(erro.fields[0]).toEqual({
      path: "to",
      code: "invalid_string",
      message: "E-mail invalido",
    });
  });

  it("valida a saida e devolve o dado transformado", async () => {
    invoke.mockResolvedValue({ data: { total: "3" }, error: null });
    const saida = {
      safeParse: (dados: unknown) => {
        const total = Number((dados as { total: string }).total);
        return Number.isFinite(total)
          ? { success: true as const, data: { total } }
          : {
              success: false as const,
              error: { issues: [{ path: ["total"], message: "Nao e numero" }] },
            };
      },
    };
    await expect(
      invokeEdge("carrier-gateway", undefined, { saida }),
    ).resolves.toEqual({ total: 3 });
  });

  it("recusa a saida fora do contrato com VALIDATION_FAILED", async () => {
    invoke.mockResolvedValue({ data: { total: "muitos" }, error: null });
    const saida = {
      safeParse: () => ({
        success: false as const,
        error: { issues: [{ path: ["total"], message: "Nao e numero" }] },
      }),
    };
    const erro = (await invokeEdge("carrier-gateway", undefined, {
      saida,
    }).catch((e) => e)) as InstanceType<typeof EdgeContractError>;
    expect(erro.code).toBe("VALIDATION_FAILED");
    expect(erro.fields[0].path).toBe("total");
  });

  it("transforma falha de rede em error tipado, sem explodir", async () => {
    invoke.mockRejectedValue(new TypeError("Failed to fetch"));
    const erro = (await invokeEdge("push-send").catch(
      (e) => e,
    )) as InstanceType<typeof EdgeContractError>;
    expect(erro).toBeInstanceOf(EdgeContractError);
    expect(erro.status).toBe(0);
    expect(erro.message).toBe("Failed to fetch");
    expect(ehErroDeContrato(erro)).toBe(true);
  });
});

describe("erroDeCorpo", () => {
  it("classifica o codigo pelo status quando o corpo nao traz code", () => {
    expect(erroDeCorpo({}, 401).code).toBe("UNAUTHORIZED");
    expect(erroDeCorpo(null, 404).code).toBe("NOT_FOUND");
    expect(erroDeCorpo(null, 502).code).toBe("UPSTREAM_ERROR");
    expect(erroDeCorpo(null, 400).code).toBe("INTERNAL_ERROR");
  });

  it("usa texto puro como mensagem", () => {
    expect(erroDeCorpo("Forbidden", 403).message).toBe("Forbidden");
  });
});
