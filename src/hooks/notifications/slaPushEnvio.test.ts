import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: mocks.invoke } },
}));

import { enviarAlertaSLAPush } from "./slaPushEnvio";

describe("enviarAlertaSLAPush", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("manda o alerta para o proprio usuario, sem userId (push-send recusa mandar para outro)", async () => {
    mocks.invoke.mockResolvedValue({ data: { sent: 2 }, error: null });

    const enviado = await enviarAlertaSLAPush({
      title: "Alerta Critico de SLA",
      message: "Entrega E-5 atrasada",
      tag: "entrega-E-5",
    });

    expect(enviado).toBe(true);
    expect(mocks.invoke).toHaveBeenCalledWith("push-send", {
      body: {
        title: "Alerta Critico de SLA",
        body: "Entrega E-5 atrasada",
        url: "/sla-dashboard",
        data: { tag: "entrega-E-5", origem: "sla" },
      },
    });
    const corpo = mocks.invoke.mock.calls[0][1].body as Record<string, unknown>;
    expect(corpo).not.toHaveProperty("userId");
  });

  it("sem inscricao push (sent = 0) devolve false sem estourar", async () => {
    mocks.invoke.mockResolvedValue({
      data: { success: true, sent: 0, total: 0 },
      error: null,
    });
    expect(
      await enviarAlertaSLAPush({ title: "t", message: "m", tag: "k" }),
    ).toBe(false);
  });

  it("503 de VAPID ausente nao vira erro na tela: so devolve false", async () => {
    mocks.invoke.mockResolvedValue({
      data: null,
      error: { message: "Edge Function returned a non-2xx status code" },
    });
    await expect(
      enviarAlertaSLAPush({ title: "t", message: "m", tag: "k" }),
    ).resolves.toBe(false);
  });

  it("excecao de rede tambem devolve false (o alerta da tela continua)", async () => {
    mocks.invoke.mockRejectedValue(new Error("offline"));
    await expect(
      enviarAlertaSLAPush({ title: "t", message: "m", tag: "k" }),
    ).resolves.toBe(false);
  });
});
