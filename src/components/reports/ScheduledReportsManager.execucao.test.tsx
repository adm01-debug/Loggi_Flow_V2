import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const render = (ui: ReactElement) =>
  rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);

// Última e próxima execução no cartão do agendamento: `last_sent_at` e
// `next_send_at` já vinham do banco, mas a tela só mostrava nome, frequência e
// destinatário. Quem agenda não tinha como saber se o relatório saiu.

const { estado } = vi.hoisted(() => ({
  estado: { reports: [] as Record<string, unknown>[] },
}));

const base = {
  id: "rel-1",
  user_id: "user-1",
  name: "Resumo semanal de entregas",
  report_type: "entregas",
  frequency: "weekly" as const,
  day_of_week: 1,
  time_of_day: "08:00:00",
  recipients: ["dono@exemplo.com"],
  filters: {},
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

vi.mock("@/hooks/analytics/useScheduledReports", () => ({
  useScheduledReports: () => ({
    reports: estado.reports,
    isLoading: false,
    createReport: { mutateAsync: vi.fn(), isPending: false },
    updateReport: { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false },
    deleteReport: { mutate: vi.fn() },
    generateReport: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { email: "operacao@exemplo.com" } }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

import { ScheduledReportsManager } from "./ScheduledReportsManager";

describe("ScheduledReportsManager - última e próxima execução", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T15:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sem datas: Nunca enviado e Aguardando próximo ciclo, sem alerta", () => {
    estado.reports = [base];
    render(<ScheduledReportsManager />);

    expect(screen.getByText("Nunca enviado")).toBeInTheDocument();
    expect(screen.getByText("Aguardando próximo ciclo")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("com datas: mostra último e próximo envio em pt-BR", () => {
    estado.reports = [
      {
        ...base,
        last_sent_at: "2026-12-01T11:00:00Z",
        next_send_at: "2026-12-08T11:00:00Z",
      },
    ];
    render(<ScheduledReportsManager />);

    expect(screen.getByText("01/12/2026 08:00")).toBeInTheDocument();
    expect(screen.getByText("08/12/2026 08:00")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ativo com next_send_at vencido há mais de 30 min: sinaliza atraso", () => {
    estado.reports = [{ ...base, next_send_at: "2026-12-07T14:00:00Z" }];
    render(<ScheduledReportsManager />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Envio atrasado há 60 min",
    );
  });

  it("inativo com next_send_at antigo: mostra Pausado e não sinaliza atraso", () => {
    estado.reports = [
      { ...base, is_active: false, next_send_at: "2026-12-01T11:00:00Z" },
    ];
    render(<ScheduledReportsManager />);

    expect(screen.getByText("Pausado")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
