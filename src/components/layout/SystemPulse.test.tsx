import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SystemPulse } from "./SystemPulse";

const saude = vi.hoisted(() => ({ iaConfigured: false }));

/** Repete o contrato da edge `health-check`: so GET, e GET nao leva corpo. */
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => {
      const canal = {
        subscribe: (cb: (status: string) => void) => {
          cb("SUBSCRIBED");
          return canal;
        },
      };
      return canal;
    },
    removeChannel: vi.fn(),
    functions: {
      invoke: async (
        _nome: string,
        opcoes: { method?: string; body?: unknown },
      ) => {
        if (opcoes.method !== "GET" || opcoes.body !== undefined) {
          return { data: null, error: new Error("METHOD_NOT_ALLOWED") };
        }
        return {
          data: {
            checks: { database: true, storage: true, auth: true, ai: false },
            latency: { database: 10, storage: 12, auth: 14, ai: null },
            ia_configured: saude.iaConfigured,
          },
          error: null,
        };
      },
    },
  },
}));

async function abrirTooltipDaIa(status: string) {
  const { container } = render(<SystemPulse />);
  const gatilho = container.querySelectorAll(".cursor-help")[3];
  fireEvent.focus(gatilho);
  await screen.findAllByText(`Status: ${status}`);
  return gatilho.querySelector("div");
}

describe("SystemPulse — Motor de IA", () => {
  it("diz não configurado, com ponto neutro, quando não há chave", async () => {
    saude.iaConfigured = false;
    const ponto = await abrirTooltipDaIa("não configurado");

    expect(screen.queryByText("Status: offline")).not.toBeInTheDocument();
    expect(ponto).not.toHaveClass("bg-destructive");
  });

  it("mostra o número da latência medida", async () => {
    saude.iaConfigured = true;
    const { container } = render(<SystemPulse />);
    fireEvent.focus(container.querySelectorAll(".cursor-help")[0]);

    expect(
      (await screen.findAllByText(/Latência: 10ms/)).length,
    ).toBeGreaterThan(0);
  });

  it("continua offline quando está configurada e o check falhou", async () => {
    saude.iaConfigured = true;
    const ponto = await abrirTooltipDaIa("offline");

    expect(ponto).toHaveClass("bg-destructive");
  });
});
