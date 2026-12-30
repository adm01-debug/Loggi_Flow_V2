// Item #35 da auditoria: a tela dizia "Conciliação concluída" mesmo quando a
// gravação falhava (RLS escondendo a linha / banco fora), e os números da
// rodada ficavam na tela como se estivessem salvos.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const { estado, toastErro } = vi.hoisted(() => ({
  estado: { upsertFalha: null as unknown },
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: toastErro, warning: vi.fn() },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false, isAdmin: true }),
}));

vi.mock("@/components/common/PageHeader", () => ({
  PageHeader: ({ actions }: { actions?: React.ReactNode }) => (
    <div>{actions}</div>
  ),
}));

const ENTREGA = {
  id: "e1",
  numero_entrega: "E-1",
  valor_frete: 100,
  nf_remessa: null,
  status: "despachado",
  transportadora: { nome_fantasia: "Rodonaves" },
};

// E590: a tela so cruza item "pendente" (a consulta ja filtra, mas o
// cruzamento confere de novo antes de montar a fatura).
const ITEM = {
  id: "i1",
  status: "pendente",
  valor: 100,
  referencia_externa: null,
  transportadora_nome: "Rodonaves",
  data_documento: null,
  created_at: "2026-12-01T00:00:00Z",
};

vi.mock("@/integrations/supabase/client", () => {
  type Resposta = { data: unknown; error: unknown; count?: number | null };

  // E590: a tela faz DUAS perguntas na tabela de itens — os pendentes
  // (select "*", filtra por "pendente") e as entregas ja usadas (select com
  // colunas, filtra por ".in"). Cada chamada de `.from` monta sua propria
  // consulta, e a pergunta e identificada pelo formato do `select`: assim nao
  // ha marcador para vazar de uma consulta para a outra.
  const consulta = (tabela: string) => {
    let usadas: boolean | null = null;
    const final = (): Promise<Resposta> => {
      if (tabela === "entregas")
        return Promise.resolve({ data: [ENTREGA], error: null });
      if (tabela === "conciliacao_itens_importados")
        return Promise.resolve({
          data: usadas ? [] : [ITEM],
          error: null,
        });
      return Promise.resolve({ data: null, error: null });
    };
    const encadeavel: Record<string, unknown> = {};
    for (const metodo of ["select", "is", "not", "order", "limit", "eq", "in"])
      encadeavel[metodo] = () => encadeavel;
    encadeavel.select = (colunas?: string) => {
      if (typeof colunas === "string" && colunas !== "*") usadas = true;
      return encadeavel;
    };
    encadeavel.not = () => {
      usadas = true;
      return encadeavel;
    };
    encadeavel.then = (ok: (v: Resposta) => unknown, falha?: (e: unknown) => unknown) =>
      final().then(ok, falha);
    encadeavel.catch = (falha: (e: unknown) => unknown) => final().catch(falha);
    encadeavel.upsert = () =>
      Promise.resolve(
        estado.upsertFalha
          ? { data: null, error: estado.upsertFalha, count: null }
          : { data: null, error: null, count: 1 },
      );
    return encadeavel;
  };

  return { supabase: { from: consulta } };
});

import ConciliacaoAutomatica from "@/pages/ConciliacaoAutomatica";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ConciliacaoAutomatica />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Conciliação Automática — resultado que não foi salvo", () => {
  beforeEach(() => {
    estado.upsertFalha = null;
    toastErro.mockClear();
  });

  it("avisa que o cruzamento não foi salvo e rotula a tabela", async () => {
    estado.upsertFalha = { message: "permission denied", code: "42501" };
    renderizar();

    await userEvent.click(
      await screen.findByRole("button", { name: /Executar Conciliação/i }),
    );

    expect(await screen.findByText(/Cruzamento NÃO salvo/i)).toBeInTheDocument();
    expect(screen.getByText(/não foi gravado no banco/i)).toBeInTheDocument();
    expect(toastErro).toHaveBeenCalledWith(
      expect.stringContaining("A conciliação NÃO foi salva"),
      expect.anything(),
    );
  });

  it("com a gravação ok, mostra o resultado como salvo", async () => {
    renderizar();

    await userEvent.click(
      await screen.findByRole("button", { name: /Executar Conciliação/i }),
    );

    expect(await screen.findByText(/Resultado da Conciliação/i)).toBeInTheDocument();
    expect(screen.queryByText(/Cruzamento NÃO salvo/i)).not.toBeInTheDocument();
  });
});
