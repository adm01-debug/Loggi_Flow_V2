import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
const insert = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    from: () => ({ insert: (...args: unknown[]) => insert(...args) }),
  },
}));

const { registrarEventoSeguranca } = await import("./registrarEventoSeguranca");

beforeEach(() => {
  invoke.mockReset();
  insert.mockReset();
});

describe("registrarEventoSeguranca", () => {
  it("usa a edge, que é quem alerta e enriquece o IP", async () => {
    invoke.mockResolvedValue({ data: { ok: true }, error: null });

    const resultado = await registrarEventoSeguranca({
      event_type: "resilience_event",
      description: "Circuit Breaker alterado para: OPEN",
      severity: "critical",
      metadata: { failures: 5 },
    });

    expect(resultado).toEqual({ ok: true, via: "edge" });
    expect(insert).not.toHaveBeenCalled();
    const [nome, opcoes] = invoke.mock.calls[0] as [
      string,
      { body: Record<string, unknown> },
    ];
    expect(nome).toBe("log-security-event");
    expect(opcoes.body).toMatchObject({
      event_type: "resilience_event",
      severity: "critical",
      metadata: { failures: 5 },
    });
  });

  it("não manda user_id para a edge, que decide o autor pelo token", async () => {
    invoke.mockResolvedValue({ data: null, error: null });

    await registrarEventoSeguranca({
      event_type: "passkey_deleted",
      description: "Passkey removida",
      user_id: "outra-pessoa",
    });

    const [, opcoes] = invoke.mock.calls[0] as [
      string,
      { body: Record<string, unknown> },
    ];
    expect(opcoes.body).not.toHaveProperty("user_id");
  });

  it("severidade ausente vira info, e não indefinida", async () => {
    invoke.mockResolvedValue({ data: null, error: null });

    await registrarEventoSeguranca({ event_type: "x", description: "y" });

    const [, opcoes] = invoke.mock.calls[0] as [
      string,
      { body: Record<string, unknown> },
    ];
    expect(opcoes.body.severity).toBe("info");
    expect(opcoes.body.metadata).toEqual({});
  });

  it("edge fora do ar: grava direto e diz que não houve alerta", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("boom") });
    insert.mockResolvedValue({ error: null });

    const resultado = await registrarEventoSeguranca({
      event_type: "passkey_registered",
      description: "Nova passkey",
      user_id: "u-1",
    });

    expect(resultado).toEqual({ ok: true, via: "banco", erro: "boom" });
    const [linhas] = insert.mock.calls[0] as [Record<string, unknown>[]];
    expect(linhas[0]).toMatchObject({
      user_id: "u-1",
      event_type: "passkey_registered",
      ip_address: null,
    });
  });

  it("falhando os dois caminhos, devolve erro em vez de lançar", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("edge off") });
    insert.mockResolvedValue({ error: { message: "rls" } });

    const resultado = await registrarEventoSeguranca({
      event_type: "x",
      description: "y",
    });

    expect(resultado).toEqual({ ok: false, via: "nenhum", erro: "rls" });
  });

  it("exceção do cliente não sobe para quem chamou", async () => {
    invoke.mockRejectedValue(new Error("sem rede"));

    await expect(
      registrarEventoSeguranca({ event_type: "x", description: "y" }),
    ).resolves.toEqual({ ok: false, via: "nenhum", erro: "sem rede" });
  });
});
