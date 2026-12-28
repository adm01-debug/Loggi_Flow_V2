// Etapa 130 — os quatro estados da tela de Transportadoras.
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

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Transportadoras from "@/pages/Transportadoras";

function renderizar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <Transportadoras />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const UMA_TRANSPORTADORA = {
  id: "t1",
  razao_social: "Transportes Alfa LTDA",
  nome_fantasia: "Alfa Log",
  cnpj: null,
  email: null,
  telefone: null,
  cidade: null,
  estado: null,
  ativa: true,
  created_at: null,
  deleted_at: null,
};

describe("Transportadoras: os quatro estados (etapa 130)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas)) delete estado.respostas[chave];
    (globalThis as unknown as { __limparFilaDuble?: () => void }).__limparFilaDuble?.();
  });

  it("carregando nao mostra o vazio antes da resposta", () => {
    Object.assign(estado.respostas, { transportadoras: new Promise(() => {}) as Resposta });
    renderizar();
    expect(screen.queryByText("Nenhuma transportadora")).toBeNull();
  });

  it("erro mostra a falha com a acao de tentar de novo", async () => {
    Object.assign(estado.respostas, {
      transportadoras: { data: null, error: new Error("falhou") },
    });
    renderizar();
    expect(await screen.findByText("Erro ao carregar transportadoras")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /tentar novamente/i })).toBeInTheDocument();
  });

  it("vazio mostra o caminho para a primeira transportadora", async () => {
    Object.assign(estado.respostas, { transportadoras: { data: [], error: null } });
    renderizar();
    expect(await screen.findByText("Nenhuma transportadora")).toBeInTheDocument();
  });

  it("cheio mostra a transportadora vinda do banco", async () => {
    Object.assign(estado.respostas, {
      transportadoras: { data: [UMA_TRANSPORTADORA], error: null },
    });
    renderizar();
    expect(await screen.findByText("Alfa Log")).toBeInTheDocument();
  });
});

// E016 — o nome encolhe com reticencias e o menu nao sai do cartao. O jsdom nao
// faz layout: aqui ficam as classes e o `title`; a medida e feita no navegador.
describe("Transportadoras: cabecalho do cartao (E016)", () => {
  const NOME = "Transportadora ".repeat(6).slice(0, 80);
  const RAZAO = `${NOME} LTDA`;

  it("nome e razao social encolhem com title e o botao de acoes nao encolhe", async () => {
    Object.assign(estado.respostas, {
      transportadoras: {
        data: [
          { ...UMA_TRANSPORTADORA, nome_fantasia: NOME, razao_social: RAZAO },
        ],
        error: null,
      },
    });
    renderizar();

    const botao = await screen.findByRole("button", {
      name: `Ações de ${NOME}`,
    });
    expect(botao).toHaveClass("shrink-0");

    const nome = screen.getByTitle(NOME);
    const razao = screen.getByTitle(RAZAO);
    expect(nome).toHaveClass("truncate");
    expect(razao).toHaveClass("truncate");

    const bloco = nome.parentElement as HTMLElement;
    expect(bloco).toHaveClass("min-w-0", "flex-1");
    expect(bloco.parentElement).toHaveClass("min-w-0", "flex-1");
    expect(bloco.previousElementSibling).toHaveClass("shrink-0");
  });
});
