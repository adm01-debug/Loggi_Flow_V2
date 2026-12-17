// Etapa 130 — os quatro estados da tela de Clientes.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

// O objeto e criado uma vez pela factory do mock; o teste troca o conteudo dele.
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

vi.mock("@/hooks/common/useDestaqueAlterado", () => ({
  useDestaqueAlterado: () => ({ destacadoId: null, destacar: vi.fn() }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return { supabase: dubleDoSupabase((estado as { respostas: Record<string, Resposta | Resposta[]> }).respostas) };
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
  // So e chamado ao apagar/descartar algo: o estado da tela nao depende dele.
  useConfirm: () => vi.fn(),
  // Cores dos icones de aviso da tela: o duble precisa existir como modulo.
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Clientes from "@/pages/Clientes";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Clientes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_LINHA = [
  {
    id: "c1",
    razao_social: "Alfa LTDA",
    nome_fantasia: null,
    cnpj: null,
    email: null,
    telefone: null,
    endereco: null,
    cidade: null,
    estado: null,
    cep: null,
    created_at: null,
    deleted_at: null,
    segmento: null,
    contatos: null,
    observacoes: null,
  },
];

/** Tabelas lidas depois da principal: a tela precisa que existam na resposta. */
const VAZIAS = { entregas: { data: [], error: null } };

describe("Clientes: os quatro estados (etapa 130)", () => {
  // Mesmo objeto sempre: a factory do mock roda uma unica vez e guarda a
  // referencia. Trocar o objeto nao chega ao duble; so o conteudo chega.
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando mostra o esqueleto da tela", () => {
    Object.assign(estado.respostas, {
      clientes: new Promise(() => {}) as Resposta,
      ...VAZIAS,
    });
    const { container } = renderizar();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByText("Erro ao carregar clientes")).toBeNull();
  });

  it("erro mostra o componente de erro com a tentativa de novo", async () => {
    Object.assign(estado.respostas, {
      clientes: { data: null, error: new Error("falhou") },
      ...VAZIAS,
    });
    renderizar();
    expect(await screen.findByText("Erro ao carregar clientes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tenta|tentar de novo|tentar/i })).toBeInTheDocument();
  });

  it("vazio mostra o caminho para o primeiro cadastro", async () => {
    Object.assign(estado.respostas, {
      clientes: { data: [], error: null },
      ...VAZIAS,
    });
    renderizar();
    expect(await screen.findByText(/Nenhum cliente/i)).toBeInTheDocument();
  });

  it("cheio mostra a linha vinda do banco", async () => {
    Object.assign(estado.respostas, {
      clientes: { data: UMA_LINHA, error: null },
      ...VAZIAS,
    });
    renderizar();
    expect(await screen.findByText("Alfa LTDA")).toBeInTheDocument();
  });
});
