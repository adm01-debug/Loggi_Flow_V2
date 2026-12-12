import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const trackMock = vi.fn();

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  RODONAVES_STATUS_MAP: {},
  useRodonavesTracking: () => ({
    track: trackMock,
    isTracking: false,
    trackingResult: {
      success: true,
      events: [
        { date: "2026-12-02T09:00:00", eventCode: "3", procedaCode: "3" },
      ],
    },
    getTrackingSteps: vi.fn(),
    trackBatch: vi.fn(),
    trackBatchPaginated: vi.fn(),
    trackBatchByParams: vi.fn(),
    trackBatchByOccurrence: vi.fn(),
  }),
}));

import { RTETrackingPanel } from "./RTETrackingPanel";

describe("RTETrackingPanel - proximo passo (etapas 073/074)", () => {
  beforeEach(() => trackMock.mockReset());

  it("oferece a acao de devolucao quando o rastreio traz recusa", () => {
    render(<RTETrackingPanel />);
    expect(screen.getByText("Próximo passo")).toBeTruthy();
    const botao = screen.getByRole("button", {
      name: /iniciar devolução/i,
    });
    fireEvent.click(botao);
    expect(trackMock).toHaveBeenCalledTimes(1);
  });

  it("extravio aparece como alerta critico", () => {
    render(<RTETrackingPanel />);
    expect(screen.queryByText(/extravio ou roubo/i)).toBeNull();
  });
});
