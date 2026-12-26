import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SystemPulse } from "./SystemPulse";

const saude = vi.hoisted(() => ({ iaConfigured: false }));

vi.mock("@/hooks/system/useNexusHealth", () => ({
  useNexusHealth: () => ({
    status: "healthy",
    checks: { database: true, storage: true, auth: true, ai: false },
    latencies: { database: 10, storage: 12, auth: 14, ai: null },
    measuredAt: "2026-12-26T12:00:00Z",
    iaConfigured: saude.iaConfigured,
  }),
}));

async function abrirTooltipDaIa() {
  const { container } = render(<SystemPulse />);
  const gatilho = container.querySelectorAll(".cursor-help")[3];
  fireEvent.focus(gatilho);
  await screen.findAllByText("Motor de IA");
  return gatilho.querySelector("div");
}

describe("SystemPulse — Motor de IA", () => {
  it("diz não configurado, com ponto neutro, quando não há chave", async () => {
    saude.iaConfigured = false;
    const ponto = await abrirTooltipDaIa();

    expect(
      screen.getAllByText("Status: não configurado").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Status: offline")).not.toBeInTheDocument();
    expect(ponto).not.toHaveClass("bg-destructive");
  });

  it("continua offline quando está configurada e o check falhou", async () => {
    saude.iaConfigured = true;
    const ponto = await abrirTooltipDaIa();

    expect(screen.getAllByText("Status: offline").length).toBeGreaterThan(0);
    expect(ponto).toHaveClass("bg-destructive");
  });
});
