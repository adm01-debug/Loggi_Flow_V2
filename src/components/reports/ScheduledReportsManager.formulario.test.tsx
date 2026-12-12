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

const h = vi.hoisted(() => ({
  reports: [] as Array<Record<string, unknown>>,
  createAsync: vi.fn(),
  updateAsync: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/hooks/analytics/useScheduledReports", () => ({
  useScheduledReports: () => ({
    reports: h.reports,
    isLoading: false,
    createReport: { mutateAsync: h.createAsync, isPending: false },
    updateReport: {
      mutate: vi.fn(),
      mutateAsync: h.updateAsync,
      isPending: false,
    },
    deleteReport: { mutate: vi.fn(), isPending: false },
    generateReport: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { email: "operacao@exemplo.com" } }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: h.toastError,
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

import { ScheduledReportsManager } from "./ScheduledReportsManager";

const relatorio = (over: Record<string, unknown> = {}) => ({
  id: "rel-9",
  user_id: "user-1",
  name: "Fechamento mensal",
  report_type: "custos",
  frequency: "monthly",
  day_of_week: null,
  day_of_month: 15,
  time_of_day: "17:30:00",
  recipients: [],
  filters: {},
  is_active: false,
  last_sent_at: null,
  next_send_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...over,
});

const NOME = "Ex: Resumo semanal de entregas";
const EMAIL = "email@exemplo.com";

const abrirCriacao = async () => {
  fireEvent.click(screen.getByRole("button", { name: /novo agendamento/i }));
  await screen.findByText("Agendar Relatório");
};

describe("ScheduledReportsManager — criar agendamento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.reports = [];
    h.createAsync.mockResolvedValue({ success: true });
    h.updateAsync.mockResolvedValue({ success: true });
  });

  it("sem destinatario preenchido avisa e nao grava", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.change(screen.getByPlaceholderText(NOME), {
      target: { value: "Teste" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar Agendamento" }));

    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        "Adicione pelo menos um destinatário",
      ),
    );
    expect(h.createAsync).not.toHaveBeenCalled();
    expect(screen.getByText("Agendar Relatório")).toBeInTheDocument();
  });

  it("destinatario so com espacos conta como vazio", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.change(screen.getByPlaceholderText(NOME), {
      target: { value: "Teste" },
    });
    fireEvent.change(screen.getByPlaceholderText(EMAIL), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar Agendamento" }));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledTimes(1));
    expect(h.createAsync).not.toHaveBeenCalled();
  });

  it("cria com os padroes, descarta destinatarios vazios e fecha o dialogo", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.change(screen.getByPlaceholderText(NOME), {
      target: { value: "Entregas da semana" },
    });
    fireEvent.change(screen.getByPlaceholderText(EMAIL), {
      target: { value: "dono@exemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /adicionar/i }));
    expect(screen.getAllByPlaceholderText(EMAIL)).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Criar Agendamento" }));

    await waitFor(() => expect(h.createAsync).toHaveBeenCalledTimes(1));
    expect(h.createAsync).toHaveBeenCalledWith({
      name: "Entregas da semana",
      report_type: "entregas",
      frequency: "weekly",
      day_of_week: 1,
      time_of_day: "08:00",
      recipients: ["dono@exemplo.com"],
      is_active: true,
    });
    expect(h.updateAsync).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByText("Agendar Relatório")).not.toBeInTheDocument(),
    );
  });

  it("Cancelar fecha o dialogo sem gravar", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(screen.queryByText("Agendar Relatório")).not.toBeInTheDocument(),
    );
    expect(h.createAsync).not.toHaveBeenCalled();
  });
});

describe("ScheduledReportsManager — editar agendamento", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.updateAsync.mockResolvedValue({ success: true });
    h.createAsync.mockResolvedValue({ success: true });
  });

  it("mensal sem destinatarios abre com uma linha vazia e usa dia do mes salvo", async () => {
    h.reports = [relatorio()];
    render(<ScheduledReportsManager />);
    fireEvent.click(screen.getByRole("button", { name: /editar/i }));

    expect(await screen.findByText("Editar Agendamento")).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText(EMAIL)).toHaveLength(1);
    expect(screen.getByPlaceholderText(EMAIL)).toHaveValue("");
    expect(screen.getByDisplayValue("15")).toBeInTheDocument();
    expect(screen.getByDisplayValue("17:30")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Salvar Alterações" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(EMAIL), {
      target: { value: "novo@exemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    await waitFor(() => expect(h.updateAsync).toHaveBeenCalledTimes(1));
    expect(h.updateAsync).toHaveBeenCalledWith({
      id: "rel-9",
      name: "Fechamento mensal",
      report_type: "custos",
      frequency: "monthly",
      day_of_week: 1,
      day_of_month: 15,
      time_of_day: "17:30",
      recipients: ["novo@exemplo.com"],
      is_active: false,
    });
    expect(h.createAsync).not.toHaveBeenCalled();
  });

  it("cancelar a edicao e abrir novo agendamento limpa o formulario", async () => {
    h.reports = [relatorio({ recipients: ["x@exemplo.com"] })];
    render(<ScheduledReportsManager />);
    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    expect(
      await screen.findByDisplayValue("Fechamento mensal"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(screen.queryByText("Editar Agendamento")).not.toBeInTheDocument(),
    );

    await abrirCriacao();
    expect(screen.getByPlaceholderText(NOME)).toHaveValue("");
    expect(screen.getByPlaceholderText(EMAIL)).toHaveValue("");
  });
  it("Esc com formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.change(screen.getByPlaceholderText(NOME), {
      target: { value: "Rascunho" },
    });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
  it("Esc com formulario limpo fecha sem pedir confirmacao", async () => {
    render(<ScheduledReportsManager />);
    await abrirCriacao();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText("Descartar o que foi digitado?"),
    ).not.toBeInTheDocument();
  });
});
