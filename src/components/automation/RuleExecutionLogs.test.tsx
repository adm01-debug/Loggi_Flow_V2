import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { RuleExecutionLogs } from "./RuleExecutionLogs";
import type { ExecucaoRegra } from "@/hooks/logistics/useRuleExecutionLogs";

/**
 * Ficha docs/pendencias/06-01-motor-regras.md, item 4: a tela do historico de execucao.
 * O hook e mockado — o contrato de leitura dele tem teste proprio
 * (src/hooks/logistics/useRuleExecutionLogs.test.ts). Aqui prova-se o que o dono ve:
 * carregando, vazio, erro, a falha na linha e a troca de filtro.
 */

const hookMock = vi.fn();
vi.mock("@/hooks/logistics/useRuleExecutionLogs", () => ({
  useRuleExecutionLogs: (...args: unknown[]) => hookMock(...args),
}));

const BASE = {
  execucoes: [] as ExecucaoRegra[],
  contagens: { total: 0, falhas: 0 },
  contagensFalhou: false,
  recarregar: vi.fn(),
  total: 0,
  currentPage: 1,
  totalPages: 1,
  nextPage: vi.fn(),
  prevPage: vi.fn(),
  isLoading: false,
  isFetching: false,
  isError: false,
  error: null as unknown,
  refetch: vi.fn(),
};

function execucao(extra: Partial<ExecucaoRegra> = {}): ExecucaoRegra {
  return {
    id: "log-1",
    criadoEm: "2026-12-01T10:00:00Z",
    regraNome: "Avisar atraso",
    ruleId: "regra-1",
    entityType: "entrega",
    entityId: "ENT-9",
    triggerEvent: "on_status_change",
    executadas: ["send_notification"],
    falhas: [{ type: "send_email", error: "sem destinatario" }],
    erro: null,
    duracaoMs: 42,
    resultado: "parcial",
    ...extra,
  };
}

beforeEach(() => {
  hookMock.mockReset();
  hookMock.mockReturnValue(BASE);
});

describe("RuleExecutionLogs", () => {
  it("abre pedindo somente as falhas", () => {
    render(<RuleExecutionLogs />);
    expect(hookMock).toHaveBeenCalledWith("falhas");
  });

  it("mostra estado de carregando", () => {
    hookMock.mockReturnValue({ ...BASE, isLoading: true });
    render(<RuleExecutionLogs />);
    expect(screen.getByText(/Carregando execu/i)).toBeTruthy();
  });

  it("mostra vazio proprio do filtro de falhas", () => {
    render(<RuleExecutionLogs />);
    expect(screen.getByText("Nenhuma falha registrada.")).toBeTruthy();
  });

  // Sem esta guarda, o padrao `{ total: 0, falhas: 0 }` do hook virava
  // "0 execucoes registradas, nenhuma com falha" quando a CONTAGEM falhou — o unico
  // numero que o dono le mostrando um zero tranquilizador em cima de uma tabela cheia.
  it("nao diz 'nenhuma com falha' quando a contagem falhou", () => {
    hookMock.mockReturnValue({
      ...BASE,
      contagensFalhou: true,
      total: 137,
    });
    render(<RuleExecutionLogs />);

    expect(screen.queryByText(/nenhuma com falha/)).toBeNull();
    expect(
      screen.getByText(/Não foi possível contar as execuções/),
    ).toBeTruthy();
  });

  it("mostra erro com botao de tentar de novo", () => {
    const recarregar = vi.fn();
    hookMock.mockReturnValue({
      ...BASE,
      isError: true,
      error: new Error("permission denied"),
      recarregar,
    });
    render(<RuleExecutionLogs />);

    expect(screen.getByText(/permission denied/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  it("lista a execucao com a regra, o resultado e a mensagem de erro da acao", () => {
    hookMock.mockReturnValue({
      ...BASE,
      execucoes: [execucao()],
      total: 1,
      contagens: { total: 4, falhas: 1 },
    });
    render(<RuleExecutionLogs />);

    expect(screen.getByText("Avisar atraso")).toBeTruthy();
    expect(screen.getByText("Parcial")).toBeTruthy();
    expect(screen.getByText(/send_email: sem destinatario/)).toBeTruthy();
    expect(screen.getByText("1 de 4 execuções tiveram falha")).toBeTruthy();
  });

  it("trocar para 'Todas' refaz a consulta sem o filtro de falha", () => {
    render(<RuleExecutionLogs />);
    fireEvent.click(screen.getByRole("button", { name: /Todas/ }));
    expect(hookMock).toHaveBeenLastCalledWith("todos");
  });

  it("navega de pagina pelo hook", () => {
    const nextPage = vi.fn();
    hookMock.mockReturnValue({
      ...BASE,
      execucoes: [execucao()],
      total: 20,
      totalPages: 2,
      nextPage,
    });
    render(<RuleExecutionLogs />);

    expect(screen.getByText(/Página 1 de 2 · 20 registros/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(nextPage).toHaveBeenCalledTimes(1);
  });
});
