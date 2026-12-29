import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// A edge `lgpd-erase-user` (direito ao esquecimento, exige papel admin) nao
// tinha nenhuma chamada em `src/`: o titular so era atendido por requisicao
// manual na API. Estes testes fixam a acao na tela de usuarios, a confirmacao
// com o e-mail digitado e o bloqueio de apagar a si mesmo.

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi
    .fn()
    .mockResolvedValue({ data: { message: "ok" }, error: null }),
}));

const PERFIS = [
  {
    id: "u-2",
    email: "titular@exemplo.com",
    full_name: "Titular Teste",
    avatar_url: null,
    cargo: "Operador",
    created_at: "2026-01-02T00:00:00Z",
  },
  {
    id: "u-1",
    email: "admin@exemplo.com",
    full_name: "Admin Logado",
    avatar_url: null,
    cargo: "Gestor",
    created_at: "2026-01-01T00:00:00Z",
  },
];

vi.mock("@/integrations/supabase/client", () => {
  // Cadeia achatada: o encadeamento do supabase-js em literais aninhados
  // estoura o limite de aninhamento do lint.
  const perfis = () => Promise.resolve({ data: PERFIS, error: null });
  const papeis = () =>
    Promise.resolve({ data: [{ user_id: "u-1", role: "admin" }], error: null });
  const from = (tabela: string) => {
    if (tabela === "profiles") {
      return { select: () => ({ order: perfis }) };
    }
    return { select: papeis, upsert: () => Promise.resolve({ error: null }) };
  };
  return { supabase: { from } };
});

vi.mock("@/lib/edgeClient", () => ({ invokeEdge: invokeMock }));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    isAdmin: true,
    user: { id: "u-1", email: "admin@exemplo.com" },
    session: { access_token: "token-admin" },
  }),
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import GerenciamentoUsuarios from "./GerenciamentoUsuarios";

// A tela tambem chama `gerenciar-usuarios` ao abrir: aqui so interessa a LGPD.
const chamadasLgpd = () =>
  invokeMock.mock.calls.filter((c) => c[0] === "lgpd-erase-user");

function renderPagina() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <GerenciamentoUsuarios />
    </QueryClientProvider>,
  );
}

describe("GerenciamentoUsuarios — apagamento LGPD", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invokeMock.mockResolvedValue({ message: "ok", usuarios: [] });
  });

  it("so chama a edge depois do e-mail do titular ser digitado", async () => {
    renderPagina();

    const botoes = await screen.findAllByRole("button", {
      name: /apagar dados \(lgpd\)/i,
    });
    const doTitular = botoes.find(
      (b) => !(b as HTMLButtonElement).disabled,
    ) as HTMLButtonElement;
    fireEvent.click(doTitular);

    const confirmar = await screen.findByRole("button", {
      name: /apagar em definitivo/i,
    });
    expect(confirmar).toBeDisabled();
    expect(chamadasLgpd()).toHaveLength(0);

    fireEvent.change(
      screen.getByPlaceholderText(/digite "titular@exemplo.com"/i),
      { target: { value: "titular@exemplo.com" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /apagar em definitivo/i }),
    );

    await waitFor(() => expect(chamadasLgpd()).toHaveLength(1));
    expect(chamadasLgpd()[0][1]).toMatchObject({ userId: "u-2" });
  });

  it("nao deixa o admin apagar os proprios dados", async () => {
    renderPagina();

    await screen.findByText("Admin Logado");
    const linhaAdmin = screen.getByText("Admin Logado").closest("tr");
    const botao = linhaAdmin?.querySelector(
      'button[title*="seus próprios dados"]',
    );
    expect(botao).toBeTruthy();
    expect(botao).toBeDisabled();
  });
});

describe("GerenciamentoUsuarios — convite e desativação", () => {
  let desativados: string[] = [];
  const pedidos = (acao: string) =>
    invokeMock.mock.calls
      .filter((c) => c[0] === "gerenciar-usuarios" && c[1].acao === acao)
      .map((c) => c[1]);

  beforeEach(() => {
    vi.clearAllMocks();
    desativados = [];
    invokeMock.mockImplementation((_nome: string, corpo: { acao: string }) =>
      Promise.resolve(
        corpo.acao === "listar"
          ? {
              usuarios: PERFIS.map((p) => ({
                id: p.id,
                desativado: desativados.includes(p.id),
                convitePendente: false,
              })),
            }
          : {},
      ),
    );
  });

  const linha = async (nome: string) =>
    (await screen.findByText(nome)).closest("tr") as HTMLTableRowElement;

  it("desativa depois da confirmação e passa a oferecer a reativação", async () => {
    renderPagina();
    const titular = within(await linha("Titular Teste"));
    const desativar = titular.getByRole("button", { name: /^desativar$/i });
    await waitFor(() => expect(desativar).toBeEnabled());
    fireEvent.click(desativar);
    expect(pedidos("desativar")).toHaveLength(0);

    desativados = ["u-2"];
    fireEvent.click(
      await screen.findByRole("button", { name: /desativar acesso/i }),
    );
    await waitFor(() =>
      expect(pedidos("desativar")).toEqual([
        { acao: "desativar", userId: "u-2" },
      ]),
    );

    fireEvent.click(await screen.findByRole("button", { name: /reativar/i }));
    await waitFor(() =>
      expect(pedidos("reativar")).toEqual([
        { acao: "reativar", userId: "u-2" },
      ]),
    );
  });

  it("não deixa o admin desativar a própria conta", async () => {
    renderPagina();
    await screen.findAllByText("Ativo");
    const propria = within(await linha("Admin Logado"));
    expect(
      propria.getByRole("button", { name: /^desativar$/i }),
    ).toBeDisabled();
  });

  it("envia o convite pelo formulário", async () => {
    renderPagina();
    fireEvent.click(
      await screen.findByRole("button", { name: /convidar usuário/i }),
    );
    const enviar = await screen.findByRole("button", {
      name: /enviar convite/i,
    });

    fireEvent.click(enviar);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Informe o nome",
    );
    expect(pedidos("convidar")).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Nome"), {
      target: { value: "Pessoa Nova" },
    });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "nova@exemplo.com" },
    });
    fireEvent.click(enviar);
    await waitFor(() =>
      expect(pedidos("convidar")).toEqual([
        {
          acao: "convidar",
          nome: "Pessoa Nova",
          email: "nova@exemplo.com",
          papel: "user",
        },
      ]),
    );
  });

  it("avisa quando a situação das contas não carrega", async () => {
    invokeMock.mockRejectedValue(new Error("função fora do ar"));
    renderPagina();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "função fora do ar",
    );
    const titular = within(await linha("Titular Teste"));
    expect(
      titular.getByRole("button", { name: /^desativar$/i }),
    ).toBeDisabled();
  });
});
