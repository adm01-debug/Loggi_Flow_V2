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
import { endOfDay, startOfDay, subDays } from "date-fns";
import { makeQueryClient } from "@/test/renderWithQuery";
import { useFilters, type FilterConfig } from "@/hooks/common/useFilters";

const banco = vi.hoisted(() => ({
  linhas: {} as Record<string, unknown[]>,
  erro: {} as Record<string, unknown>,
  chamadas: [] as Array<{ tabela: string; metodo: string; args: unknown[] }>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = (tabela: string) => {
    // Como o banco: o recorte por `created_at` vale antes do limite.
    let de = "";
    let ate = "9";
    let limite = Infinity;
    const resposta = () => {
      const erro = banco.erro[tabela] ?? null;
      const data = erro
        ? null
        : (banco.linhas[tabela] ?? [])
            .filter((linha) => {
              const em = (linha as { created_at?: string }).created_at;
              return !em || (em >= de && em <= ate);
            })
            .slice(0, limite);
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
            if (metodo === "limit") limite = args[0] as number;
            if (args[0] === "created_at") {
              if (metodo === "gte") de = args[1] as string;
              if (metodo === "lte") ate = args[1] as string;
            }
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
vi.mock("@/hooks/notifications/useAudioFeedback", () => ({
  useAudioFeedback: () => ({
    playSuccess: vi.fn(),
    playWhoosh: vi.fn(),
    playNotification: vi.fn(),
  }),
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

function escolher(atalho: string) {
  fireEvent.click(screen.getByRole("button", { name: /selecione o período/i }));
  fireEvent.click(screen.getByRole("button", { name: atalho }));
}

const escolherHoje = () => escolher("Hoje");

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
    expect(await screen.findByText("Alfa")).toBeInTheDocument();
  });

  it("Despachos: o periodo alcanca o que ficou fora das 200 entregas mais recentes", async () => {
    banco.linhas.entregas = [
      ...Array.from({ length: 200 }, (_, i) =>
        entrega(`r${i}`, "Alfa", new Date()),
      ),
      entrega("antiga", "Beta", subDays(new Date(), 1)),
    ];
    renderizar(<Despachos />);
    expect(await screen.findAllByText("Alfa")).toHaveLength(200);
    expect(screen.queryByText("Beta")).toBeNull();
    escolher("Ontem");
    expect(await screen.findByText("Beta")).toBeInTheDocument();
    expect(recorte("entregas")).toEqual({
      de: startOfDay(subDays(new Date(), 1)).toISOString(),
      ate: endOfDay(subDays(new Date(), 1)).toISOString(),
    });
  }, 30_000);

  it("Despachos: periodo sem entregas nao vira `nenhum despacho aguardando`", async () => {
    banco.linhas.entregas = [entrega("1", "Alfa", new Date())];
    renderizar(<Despachos />);
    expect(await screen.findByText("Alfa")).toBeInTheDocument();
    escolher("Ontem");
    await waitFor(() => expect(screen.queryByText("Alfa")).toBeNull());
    await waitFor(() =>
      expect(screen.queryByText(/carregando malha/i)).toBeNull(),
    );
    expect(screen.queryByText("Nenhum despacho aguardando")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /resetar filtros/i }));
    expect(await screen.findByText("Alfa")).toBeInTheDocument();
  });

  it("Despachos: mover um card nao deixa a etapa antiga em outro periodo", async () => {
    banco.linhas.entregas = [entrega("1", "Alfa", new Date())];
    const client = makeQueryClient();
    // Como no app (src/App.tsx): o que esta em cache vale por um minuto.
    client.setDefaultOptions({ queries: { staleTime: 60_000, retry: false } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Despachos />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Alfa")).toBeInTheDocument();
    escolherHoje();
    await waitFor(() => expect(recorte("entregas").de).toBeDefined());
    const prosseguir = await screen.findByRole("button", {
      name: /iniciar cotação/i,
    });
    banco.linhas.entregas = [entrega("1", "Alfa movida", new Date())];
    fireEvent.click(prosseguir);
    expect(await screen.findByText("Alfa movida")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /resetar filtros/i }));
    await waitFor(() => expect(screen.queryByText("Alfa")).toBeNull());
    expect(await screen.findByText("Alfa movida")).toBeInTheDocument();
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
