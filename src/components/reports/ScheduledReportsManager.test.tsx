import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const render = (ui: ReactElement) =>
  rtlRender(<ConfirmProvider>{ui}</ConfirmProvider>);

// O backend de relatorios agendados ja aceitava `action: "update"`
// (supabase/functions/scheduled-reports/fields.ts) e o hook ja expunha
// `updateReport`, mas a tela so sabia criar, gerar e excluir: nao havia como
// corrigir um agendamento errado nem pausar um que estava enviando email todo
// dia. Estes testes fixam as duas acoes que faltavam.

const { updateMutate, updateMutateAsync, createMutateAsync, deleteMutate } =
  vi.hoisted(() => ({
    updateMutate: vi.fn(),
    updateMutateAsync: vi.fn().mockResolvedValue({ success: true }),
    createMutateAsync: vi.fn().mockResolvedValue({ success: true }),
    deleteMutate: vi.fn(),
  }));

const report = {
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
    reports: [report],
    isLoading: false,
    createReport: { mutateAsync: createMutateAsync, isPending: false },
    updateReport: {
      mutate: updateMutate,
      mutateAsync: updateMutateAsync,
      isPending: false,
    },
    deleteReport: { mutate: deleteMutate },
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

describe("ScheduledReportsManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("abre o agendamento existente no formulario e salva pela acao de update", async () => {
    render(<ScheduledReportsManager />);

    fireEvent.click(screen.getByRole("button", { name: /editar/i }));

    expect(await screen.findByText("Editar Agendamento")).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("Resumo semanal de entregas"),
    ).toBeInTheDocument();
    // HH:MM:SS do banco precisa chegar ao <input type="time"> como HH:MM.
    expect(screen.getByDisplayValue("08:00")).toBeInTheDocument();
    expect(screen.getByDisplayValue("dono@exemplo.com")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /salvar alterações/i }));

    await waitFor(() => expect(updateMutateAsync).toHaveBeenCalledTimes(1));
    expect(createMutateAsync).not.toHaveBeenCalled();
    expect(updateMutateAsync.mock.calls[0][0]).toMatchObject({
      id: "rel-1",
      name: "Resumo semanal de entregas",
      report_type: "entregas",
      frequency: "weekly",
      recipients: ["dono@exemplo.com"],
    });
  });

  it("pausa o agendamento invertendo is_active", async () => {
    render(<ScheduledReportsManager />);

    fireEvent.click(
      screen.getByRole("switch", { name: /pausar agendamento/i }),
    );

    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1));
    expect(updateMutate.mock.calls[0][0]).toMatchObject({
      id: "rel-1",
      is_active: false,
    });
  });

  it("pergunta antes de excluir e so chama o banco no confirmado", async () => {
    render(<ScheduledReportsManager />);
    fireEvent.click(await screen.findByRole("button", { name: /excluir agendamento/i }));

    expect(deleteMutate).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: /^excluir$/i }));

    await waitFor(() =>
      expect(deleteMutate).toHaveBeenCalledWith(report.id),
    );
  });
});
