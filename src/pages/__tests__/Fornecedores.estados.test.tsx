// Etapa 130 — os quatro estados da tela de Fornecedores.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/components/layout/MainLayout", async () => {
  const { Provedores } = await import("@/test/estadosDeTela.mock");
  // O MainLayout real traz os provedores do app; o duble traz so os que a tela usa.
  return { MainLayout: Provedores };
});

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> }).respostas,
    ),
  };
});

/** As mesmas chaves do arquivo real: o dialogo le `icon` de cada tipo. */
const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  // Cores dos icones de aviso da tela: o duble precisa existir como modulo.
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Fornecedores from "@/pages/Fornecedores";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Fornecedores />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UM_FORNECEDOR = {
  id: "f1",
  razao_social: "Fornecedora Alfa LTDA",
  nome_fantasia: null,
  cnpj: null,
  email: null,
  telefone: null,
  endereco: null,
  cidade: null,
  estado: null,
  created_at: null,
  deleted_at: null,
};

/** Tabelas auxiliares que a tela carrega junto da principal. */
const AUXILIARES = { coletas: { data: [], error: null } };

describe("Fornecedores: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando nao mostra o vazio antes da resposta", () => {
    Object.assign(estado.respostas, {
      fornecedores: new Promise(() => {}) as Resposta,
      ...AUXILIARES,
    });
    renderizar();
    expect(screen.queryByText("Nenhum fornecedor")).toBeNull();
  });

  it("erro mostra a falha com a ação de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      fornecedores: { data: null, error: new Error("falhou") },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("Erro ao carregar fornecedores")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tentar novamente/i })).toBeInTheDocument();
  });

  it("vazio mostra o caminho para o primeiro cadastro", async () => {
    Object.assign(estado.respostas, {
      fornecedores: { data: [], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("Nenhum fornecedor")).toBeInTheDocument();
  });

  it("cheio mostra o fornecedor vindo do banco", async () => {
    Object.assign(estado.respostas, {
      fornecedores: { data: [UM_FORNECEDOR], error: null },
      ...AUXILIARES,
    });
    renderizar();
    expect(await screen.findByText("Fornecedora Alfa LTDA")).toBeInTheDocument();
  });
});
