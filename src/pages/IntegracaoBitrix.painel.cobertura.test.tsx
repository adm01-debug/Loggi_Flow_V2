import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  invoke: vi.fn(),
  config: null as null | Record<string, unknown>,
  logs: [] as Array<Record<string, unknown>>,
  pendentes: 0,
  flags: [] as unknown[],
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: h.flags, isLoading: false }),
}));
vi.mock("@/hooks/integrations/useBitrixConfig", () => ({
  useBitrixConfig: () => ({
    data: h.config,
    salvar: { mutateAsync: vi.fn() },
  }),
}));
vi.mock("@/components/integrations/BitrixFieldMapping", () => ({
  BitrixFieldMapping: () => <div data-testid="mapeamento" />,
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    let contagem = false;
    const b: Record<string, unknown> = {
      select: (_c?: string, o?: { head?: boolean }) => {
        contagem = Boolean(o?.head);
        return b;
      },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
        Promise.resolve(
          contagem
            ? { data: null, count: h.pendentes, error: null }
            : { data: h.logs, error: null },
        ).then(ok, ko),
    };
    for (const m of ["order", "limit", "in", "eq", "upsert"]) b[m] = () => b;
    return b;
  };
  return {
    supabase: { from: () => criar(), functions: { invoke: h.invoke } },
  };
});

import IntegracaoBitrix from "./IntegracaoBitrix";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <IntegracaoBitrix />
    </QueryClientProvider>,
  );
  return { spy };
}

const abrirAba = (nome: RegExp | string) =>
  fireEvent.mouseDown(screen.getByRole("tab", { name: nome }), { button: 0 });

function erroDeFuncao(corpo: unknown, mensagem = "non-2xx") {
  return Object.assign(new Error(mensagem), {
    context: { json: () => Promise.resolve(corpo) },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.config = null;
  h.logs = [];
  h.pendentes = 0;
  h.flags = [];
  h.invoke.mockResolvedValue({
    data: { coletas_synced: 4, entregas_synced: 2 },
    error: null,
  });
});

describe("IntegracaoBitrix — cartoes de status", () => {
  it("sem configuracao nem logs mostra desconectado e sem sincronizacao", async () => {
    montar();
    expect(await screen.findByText("Desconectado")).toBeInTheDocument();
    expect(screen.getByText("Inativo")).toBeInTheDocument();
    expect(
      screen.getByText("Nenhuma sincronização registrada ainda"),
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhuma")).toBeInTheDocument();
    expect(screen.getByText("Próxima em: ~60 min")).toBeInTheDocument();
  });

  it("configuracao ativa com webhook mostra conectado e o intervalo", async () => {
    h.config = {
      is_active: true,
      webhook_url: "https://x.bitrix24.com.br/rest/1/k/",
      sync_interval_minutes: 30,
    };
    montar();
    expect(await screen.findByText("Saudável")).toBeInTheDocument();
    expect(screen.getByText("Conectado")).toBeInTheDocument();
    expect(screen.getByText("Próxima em: ~30 min")).toBeInTheDocument();
  });

  it("linha ativa sem webhook nao conta como conectada", async () => {
    h.config = { is_active: true, webhook_url: "" };
    montar();
    expect(await screen.findByText("Desconectado")).toBeInTheDocument();
  });

  it("resume o ultimo log, o ultimo sucesso e soma os itens sincronizados", async () => {
    h.logs = [
      {
        id: "l1",
        status: "ERROR",
        created_at: "2026-03-05T15:00:00Z",
        synced_items_count: 3,
        error_message: "falhou",
      },
      {
        id: "l2",
        status: "SUCCESS",
        created_at: "2026-03-04T15:00:00Z",
        synced_items_count: 10,
        error_message: null,
      },
      {
        id: "l3",
        status: "SUCCESS",
        created_at: null,
        synced_items_count: null,
        error_message: null,
      },
    ];
    montar();
    expect(
      await screen.findByText(
        /Último log: \d{2}\/\d{2}\/2026 \d{2}:\d{2} \(ERROR\)/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("13")).toBeInTheDocument();
    expect(screen.getByText(/^\d{2}:\d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it("aba Visao Geral lista entidades e eventos de webhook", async () => {
    montar();
    expect(await screen.findByText("Clientes & Contatos")).toBeInTheDocument();
    expect(screen.getByText("ONCRMDEALUPDATE")).toBeInTheDocument();
    expect(screen.getByText("ONCRMCOMPANYUPDATE")).toBeInTheDocument();
  });

  it("aba Mapeamento renderiza o editor de mapeamento", async () => {
    montar();
    await screen.findByText("Desconectado");
    abrirAba("Mapeamento");
    expect(await screen.findByTestId("mapeamento")).toBeInTheDocument();
  });
});

describe("IntegracaoBitrix — log de eventos", () => {
  it("mostra cada evento com status, itens e mensagem", async () => {
    h.logs = [
      {
        id: "l1",
        status: "ERROR",
        created_at: "2026-03-05T15:00:00Z",
        synced_items_count: 0,
        error_message: "token invalido",
      },
      {
        id: "l2",
        status: "SUCCESS",
        created_at: null,
        synced_items_count: 7,
        error_message: null,
      },
    ];
    montar();
    await screen.findByText(/Último log/);
    abrirAba("Log de Eventos");
    expect(
      await screen.findByText("Histórico de Integração"),
    ).toBeInTheDocument();
    expect(screen.getByText("token invalido")).toBeInTheDocument();
    expect(screen.getByText("0 itens")).toBeInTheDocument();
    expect(screen.getByText("7 itens")).toBeInTheDocument();
    expect(screen.getByText("Processado com sucesso")).toBeInTheDocument();
    expect(screen.getByText("Data desconhecida")).toBeInTheDocument();
    expect(
      screen.getByText(/^\d{2}\/\d{2}\/2026 \d{2}:\d{2}:\d{2}$/),
    ).toBeInTheDocument();
  });
});

describe("IntegracaoBitrix — sincronizacao e alertas", () => {
  it("sincroniza, avisa as quantidades e recarrega os logs", async () => {
    const { spy } = montar();
    fireEvent.click(
      await screen.findByRole("button", { name: /Sincronizar Agora/ }),
    );
    await waitFor(() =>
      expect(h.toast.success).toHaveBeenCalledWith(
        "Sincronização concluída: 4 coletas, 2 entregas.",
      ),
    );
    expect(h.invoke).toHaveBeenCalledWith("bitrix24-integration", {
      body: { action: "sync_deals" },
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: ["bitrix-logs"] });
  });

  it("erro da funcao mostra a causa vinda do corpo da resposta", async () => {
    h.invoke.mockResolvedValue({
      data: null,
      error: erroDeFuncao({ error: "credencial ausente" }),
    });
    montar();
    fireEvent.click(
      await screen.findByRole("button", { name: /Sincronizar Agora/ }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "Erro na sincronização: credencial ausente",
      ),
    );
  });

  it("corpo sem JSON cai na mensagem do proprio erro", async () => {
    h.invoke.mockResolvedValue({
      data: null,
      error: Object.assign(new Error("non-2xx"), {
        context: { json: () => Promise.reject(new Error("nao e json")) },
      }),
    });
    montar();
    fireEvent.click(
      await screen.findByRole("button", { name: /Sincronizar Agora/ }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "Erro na sincronização: non-2xx",
      ),
    );
  });

  it("resposta 200 com campo error tambem vira erro", async () => {
    h.invoke.mockResolvedValue({
      data: { error: "limite diario" },
      error: null,
    });
    montar();
    fireEvent.click(
      await screen.findByRole("button", { name: /Sincronizar Agora/ }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "Erro na sincronização: limite diario",
      ),
    );
  });

  it("alertas: sem pendencias reais no retorno avisa que a fila esta vazia", async () => {
    h.pendentes = 2;
    h.invoke.mockResolvedValue({
      data: { pendentes: 0, enviados: 0, falhas: [] },
      error: null,
    });
    const { spy } = montar();
    const botao = await screen.findByRole("button", {
      name: /Enviar 2 Alerta\(s\) ao CRM/,
    });
    await waitFor(() => expect(botao).toBeEnabled());
    fireEvent.click(botao);
    await waitFor(() =>
      expect(h.toast.info).toHaveBeenCalledWith(
        "Nenhum alerta crítico na fila.",
      ),
    );
    expect(spy).toHaveBeenCalledWith({
      queryKey: ["bitrix-alertas-pendentes"],
    });
  });

  it("alertas: erro da funcao traduz o codigo do corpo para portugues", async () => {
    h.pendentes = 1;
    h.invoke.mockResolvedValue({
      data: null,
      error: erroDeFuncao({
        error: "BITRIX24_WEBHOOK_URL not configured",
      }),
    });
    montar();
    const botao = await screen.findByRole("button", {
      name: /Enviar 1 Alerta/,
    });
    await waitFor(() => expect(botao).toBeEnabled());
    fireEvent.click(botao);
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "Configure o webhook do Bitrix24 antes de enviar os alertas.",
      ),
    );
  });

  it("alertas: codigo desconhecido e repassado sem traducao", async () => {
    h.pendentes = 1;
    h.invoke.mockResolvedValue({ data: { error: "codigo_novo" }, error: null });
    montar();
    const botao = await screen.findByRole("button", {
      name: /Enviar 1 Alerta/,
    });
    await waitFor(() => expect(botao).toBeEnabled());
    fireEvent.click(botao);
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith("codigo_novo"),
    );
  });

  it("botao de alertas fica travado quando a fila esta vazia", async () => {
    montar();
    const botao = await screen.findByRole("button", {
      name: /Sem Alertas na Fila/,
    });
    expect(botao).toBeDisabled();
    expect(within(botao).queryByText(/Enviar/)).toBeNull();
  });
});
