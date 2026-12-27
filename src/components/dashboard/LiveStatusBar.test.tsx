import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { LiveStatusBar } from "./LiveStatusBar";

const h = vi.hoisted(() => ({
  metrics: undefined as { lastSync: string } | undefined,
}));

vi.mock("@/hooks/analytics/useDashboardMetrics", () => ({
  useDashboardMetrics: () => ({ data: h.metrics, isFetching: false }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), warning: vi.fn() },
}));

const mudarRede = (online: boolean) =>
  act(() => {
    window.dispatchEvent(new Event(online ? "online" : "offline"));
  });

describe("LiveStatusBar", () => {
  afterEach(() => {
    h.metrics = undefined;
  });

  it("mostra em uma linha a conexão e a hora da última atualização", () => {
    h.metrics = { lastSync: new Date(2026, 11, 26, 0, 27, 45).toISOString() };
    const { container } = render(<LiveStatusBar />);

    expect(container.firstChild).toHaveClass("flex", "h-[36px]");
    expect(container).toHaveTextContent(/^ConectadoAtualizado às 00:27$/);
    expect(screen.getByText("Conectado")).toHaveClass("text-success");
  });

  it("sem lastSync mostra só a conexão", () => {
    const { container } = render(<LiveStatusBar />);

    expect(container).toHaveTextContent(/^Conectado$/);
  });

  it("acompanha a queda e a volta da rede", () => {
    render(<LiveStatusBar />);

    mudarRede(false);
    expect(screen.getByText("Sem conexão")).toHaveClass("text-destructive");
    expect(screen.queryByText("Conectado")).not.toBeInTheDocument();

    mudarRede(true);
    expect(screen.getByText("Conectado")).toBeInTheDocument();
  });
});
