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
  estado: {
    reports: [] as Array<Record<string, unknown>>,
    isLoading: false,
    createPending: false,
    updatePending: false,
    deletePending: false,
    generatePending: false,
  },
  createAsync: vi.fn(),
  updateAsync: vi.fn(),
  updateMutate: vi.fn(),
  deleteMutate: vi.fn(),
  generateAsync: vi.fn(),
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  },
}));

vi.mock("@/hooks/analytics/useScheduledReports", () => ({
  useScheduledReports: () => ({
    reports: h.estado.reports,
    isLoading: h.estado.isLoading,
    createReport: {
      mutateAsync: h.createAsync,
      isPending: h.estado.createPending,
    },
    updateReport: {
      mutate: h.updateMutate,
      mutateAsync: h.updateAsync,
      isPending: h.estado.updatePending,
    },
    deleteReport: { mutate: h.deleteMutate, isPending: h.estado.deletePending },
    generateReport: {
      mutateAsync: h.generateAsync,
      isPending: h.estado.generatePending,
    },
  }),
}));
vi.mock("sonner", () => ({ toast: h.toast }));

import { ScheduledReportsManager } from "./ScheduledReportsManager";

const relatorio = (over: Record<string, unknown> = {}) => ({
  id: "rel-1",
  user_id: "user-1",
  name: "Resumo semanal",
  report_type: "custos",
  frequency: "weekly",
  day_of_week: 1,
  time_of_day: "08:00:00",
  recipients: ["a@exemplo.com", "b@exemplo.com"],
  filters: {},
  is_active: true,
  last_sent_at: null,
  next_send_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...over,
});

const NOME = "Ex: Resumo semanal de entregas";
const EMAIL = "email@exemplo.com";

describe("ScheduledReportsManager — estados da lista", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(h.estado, {
      reports: [],
      isLoading: false,
      createPending: false,
      updatePending: false,
      deletePending: false,
      generatePending: false,
    });
    h.createAsync.mockResolvedValue({ success: true });
    h.updateAsync.mockResolvedValue({ success: true });
    h.generateAsync.mockResolvedValue({ success: true });
  });

  it("carregando mostra esqueletos e nao mostra o estado vazio", () => {
    h.estado.isLoading = true;
    const { container } = render(<ScheduledReportsManager />);
    expect(container.querySelectorAll(".animate-pulse")).toHaveLength(2);
    expect(
      screen.queryByText("Nenhum relatório agendado"),
    ).not.toBeInTheDocument();
  });

  it("sem agendamentos mostra o vazio e o botao abre o dialogo de criacao", async () => {
    render(<ScheduledReportsManager />);
    expect(screen.getByText("Nenhum relatório agendado")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /criar primeiro agendamento/i }),
    );
    expect(await screen.findByText("Agendar Relatório")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(NOME)).toHaveValue("");
    expect(
      screen.getByRole("button", { name: "Criar Agendamento" }),
    ).toBeInTheDocument();
  });

  it("cartao mostra nome, frequencia, horario, destinatarios e status ativo", () => {
    h.estado.reports = [relatorio()];
    render(<ScheduledReportsManager />);
    expect(screen.getByText("Resumo semanal")).toBeInTheDocument();
    expect(screen.getByText("Semanal")).toBeInTheDocument();
    expect(screen.getByText("08:00:00")).toBeInTheDocument();
    expect(
      screen.getByText("a@exemplo.com, b@exemplo.com"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    expect(screen.getByText("Nunca enviado")).toBeInTheDocument();
  });

  it("agendamento pausado mostra Inativo e Pausado, e o switch reativa", () => {
    h.estado.reports = [relatorio({ is_active: false })];
    render(<ScheduledReportsManager />);
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(screen.getByText("Pausado")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("switch", { name: /ativar agendamento/i }),
    );
    expect(h.updateMutate).toHaveBeenCalledWith({
      id: "rel-1",
      name: "Resumo semanal",
      report_type: "custos",
      frequency: "weekly",
      day_of_week: 1,
      day_of_month: undefined,
      time_of_day: "08:00:00",
      recipients: ["a@exemplo.com", "b@exemplo.com"],
      is_active: true,
    });
  });

  it("gravacoes em andamento desabilitam gerar, excluir e o switch", () => {
    h.estado.reports = [relatorio()];
    h.estado.generatePending = true;
    h.estado.deletePending = true;
    h.estado.updatePending = true;
    render(<ScheduledReportsManager />);
    expect(screen.getByRole("button", { name: /gerar agora/i })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /excluir agendamento/i }),
    ).toBeDisabled();
    expect(screen.getByRole("switch")).toBeDisabled();
  });
});

describe("ScheduledReportsManager — gerar agora", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(h.estado, {
      reports: [relatorio({ report_type: "sla" })],
      isLoading: false,
      createPending: false,
      updatePending: false,
      deletePending: false,
      generatePending: false,
    });
  });

  it("sucesso: gera pelo tipo do relatorio e avisa", async () => {
    h.generateAsync.mockResolvedValue({ success: true });
    render(<ScheduledReportsManager />);
    fireEvent.click(screen.getByRole("button", { name: /gerar agora/i }));

    await waitFor(() =>
      expect(h.toast.success).toHaveBeenCalledWith(
        "Relatório gerado com sucesso!",
      ),
    );
    expect(h.toast.loading).toHaveBeenCalledWith("Gerando relatório...");
    expect(h.generateAsync).toHaveBeenCalledWith({ report_type: "sla" });
    expect(h.toast.dismiss).toHaveBeenCalledTimes(1);
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("falha: avisa o erro e nao mostra sucesso", async () => {
    h.generateAsync.mockRejectedValue(new Error("edge fora"));
    render(<ScheduledReportsManager />);
    fireEvent.click(screen.getByRole("button", { name: /gerar agora/i }));

    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith("Erro ao gerar relatório"),
    );
    expect(h.toast.dismiss).toHaveBeenCalledTimes(1);
    expect(h.toast.success).not.toHaveBeenCalled();
  });
});

describe("ScheduledReportsManager — falha ao salvar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(h.estado, { reports: [], isLoading: false });
  });

  it("mutacao rejeitada nao gera rejeicao sem tratamento e mantem o dialogo aberto", async () => {
    const naoTratadas: unknown[] = [];
    const ouvinte = (e: unknown) => naoTratadas.push(e);
    process.on("unhandledRejection", ouvinte);
    h.createAsync.mockRejectedValue(new Error("edge fora"));
    render(<ScheduledReportsManager />);
    fireEvent.click(
      screen.getByRole("button", { name: /criar primeiro agendamento/i }),
    );
    await screen.findByText("Agendar Relatório");
    fireEvent.change(screen.getByPlaceholderText(NOME), {
      target: { value: "Resumo" },
    });
    fireEvent.change(screen.getByPlaceholderText(EMAIL), {
      target: { value: "a@exemplo.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar Agendamento" }));

    await waitFor(() => expect(h.createAsync).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    process.off("unhandledRejection", ouvinte);

    expect(naoTratadas).toEqual([]);
    expect(screen.getByText("Agendar Relatório")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(NOME)).toHaveValue("Resumo");
    expect(h.toast.error).not.toHaveBeenCalled();
  });
});
