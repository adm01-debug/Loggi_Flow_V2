// O seletor de periodo do FilterBar precisa recortar a lista de cada tela que o exibe.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  renderHook,
  act,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { endOfDay, startOfDay } from "date-fns";
import { makeQueryClient } from "@/test/renderWithQuery";
import { useFilters, type FilterConfig } from "@/hooks/common/useFilters";

const banco = vi.hoisted(() => ({
  linhas: {} as Record<string, unknown[]>,
  erro: {} as Record<string, unknown>,
  chamadas: [] as Array<{ tabela: string; metodo: string; args: unknown[] }>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    const resposta = () => {
      const erro = banco.erro[tabela] ?? null;
      const data = erro ? null : (banco.linhas[tabela] ?? []);
      return Promise.resolve({ data, error: erro, count: data?.length ?? 0 });
    };
    const api: unknown = new Proxy(
      {},
      {
        get(_alvo, metodo: string) {
          if (metodo === "then")
            return (
              ok: (v: unknown) => unknown,
              falha?: (e: unknown) => unknown,
            ) => resposta().then(ok, falha);
          return (...args: unknown[]) => {
            banco.chamadas.push({ tabela, metodo, args });
            return api;
          };
        },
      },
    );
    return api;
  };
  const canal = {
    on: () => canal,
    subscribe: () => canal,
    unsubscribe: () => {},
  };
  return {
    supabase: {
      from: consulta,
      channel: () => canal,
      removeChannel: () => {},
      rpc: () => Promise.resolve({ data: null, error: null }),
    },
  };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, profile: null, loading: false }),
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirmDelete: vi.fn() }),
  typeConfig: {
    danger: { icon: () => null },
    warning: { icon: () => null },
    info: { icon: () => null },
    success: { icon: () => null },
    critical: { icon: () => null },
  },
}));
vi.mock("@/hooks/data/useNotificacoesRealtime", () => ({
  useNotificacoesRealtime: () => undefined,
}));
vi.mock("@/components/notifications/PushNotificationCard", () => ({
  PushNotificationCard: () => null,
}));
vi.mock("@/components/notifications/AvisosEnviadosPanel", () => ({
  AvisosEnviadosPanel: () => null,
}));

import Despachos from "@/pages/Despachos";
import Notificacoes from "@/pages/Notificacoes";
import { AuditTrailViewer } from "@/components/audit/AuditTrailViewer";

function renderizar(tela: React.ReactElement) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>{tela}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function escolherHoje() {
  fireEvent.click(screen.getByRole("button", { name: /selecione o período/i }));
  fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
}

/** Limites enviados ao banco para `created_at`. */
function recorte(tabela: string) {
  const valor = (metodo: string) =>
    banco.chamadas.find(
      (c) =>
        c.tabela === tabela &&
        c.metodo === metodo &&
        c.args[0] === "created_at",
    )?.args[1];
  return { de: valor("gte"), ate: valor("lte") };
}

const hojeInteiro = () => ({
  de: startOfDay(new Date()).toISOString(),
  ate: endOfDay(new Date()).toISOString(),
});

const entrega = (id: string, cliente: string, criada: Date) => ({
  id,
  numero_entrega: `ENT-${id}`,
  status: "pronto_despacho",
  version: 1,
  created_at: criada.toISOString(),
  cliente: { razao_social: cliente, nome_fantasia: cliente },
});

beforeEach(() => {
  banco.linhas = {};
  banco.erro = {};
  banco.chamadas.length = 0;
});

describe("filtro por periodo", () => {
  it("o periodo vale por dias inteiros, mesmo com `from` e `to` no mesmo instante", () => {
    const config: FilterConfig<{ em: string }> = { dateRange: { field: "em" } };
    const linhas = [
      { em: startOfDay(new Date()).toISOString() },
      { em: endOfDay(new Date()).toISOString() },
      { em: new Date(2020, 0, 1).toISOString() },
    ];
    const { result } = renderHook(() => useFilters(linhas, config));
    const agora = new Date();
    act(() => result.current.setDateRange({ from: agora, to: agora }));
    expect(result.current.filteredData).toEqual(linhas.slice(0, 2));
  });

  it("Despachos: o periodo tira da fila o que foi criado fora dele", async () => {
    banco.linhas.entregas = [
      entrega("1", "Alfa", new Date()),
      entrega("2", "Beta", new Date(2020, 0, 1)),
    ];
    renderizar(<Despachos />);
    expect(await screen.findByText("Beta")).toBeInTheDocument();
    escolherHoje();
    await waitFor(() => expect(screen.queryByText("Beta")).toBeNull());
    expect(screen.getByText("Alfa")).toBeInTheDocument();
  });

  it("Notificacoes: o periodo vai na consulta e a limpeza o desfaz", async () => {
    renderizar(<Notificacoes />);
    await screen.findByText("Nenhuma notificação");
    expect(recorte("notifications")).toEqual({ de: undefined, ate: undefined });
    escolherHoje();
    await waitFor(() =>
      expect(recorte("notifications")).toEqual(hojeInteiro()),
    );
    fireEvent.click(screen.getByRole("button", { name: /resetar filtros/i }));
    expect(
      screen.getByRole("button", { name: /selecione o período/i }),
    ).toBeInTheDocument();
  });

  it("Auditoria: o periodo vai na consulta sem desmontar os filtros", async () => {
    renderizar(<AuditTrailViewer />);
    await screen.findByText("Nenhum log encontrado");
    escolherHoje();
    // Sem tela de espera no meio: o atalho escolhido continua no botao.
    expect(screen.getByRole("button", { name: /^hoje$/i })).toBeInTheDocument();
    await waitFor(() => expect(recorte("audit_logs")).toEqual(hojeInteiro()));
    expect(
      screen.getByRole("button", { name: /resetar filtros/i }),
    ).toBeInTheDocument();
  });

  it("Auditoria: falha na consulta nao vira `nenhum log`", async () => {
    banco.erro.audit_logs = { message: "falhou" };
    renderizar(<AuditTrailViewer />);
    expect(
      await screen.findByText(
        "Não foi possível carregar a trilha de auditoria",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nenhum log encontrado")).toBeNull();
  });
});
