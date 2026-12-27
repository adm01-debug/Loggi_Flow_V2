import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SystemPulse } from "./SystemPulse";

vi.mock("@/hooks/system/useNexusHealth", () => ({
  // Sonda ainda nao confirmada: ha latencia, mas nenhuma hora de medicao.
  useNexusHealth: () => ({
    status: "healthy",
    checks: { database: true, storage: true, auth: true, ai: true },
    latencies: { database: 10, storage: 12, auth: 14, ai: 16 },
    measuredAt: null,
    iaConfigured: true,
  }),
}));

describe("SystemPulse — hora da medição", () => {
  it("não escreve uma data inválida quando não há hora medida", async () => {
    const { container } = render(<SystemPulse />);
    fireEvent.focus(container.querySelectorAll(".cursor-help")[0]);
    const linhas = await screen.findAllByText(/Latência:/);
    for (const linha of linhas) {
      expect(linha.textContent).not.toContain("Invalid Date");
    }
  });
});
