// E146 — responsável por ocorrência e filtro "minhas ocorrências".
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { TooltipProvider } from "@/components/ui/tooltip";

const mocks = vi.hoisted(() => ({
  auth: { user: { id: "eu" }, isAdmin: false },
  ocorrencias: [] as Record<string, unknown>[],
  perfis: { data: [] as unknown[], error: null as unknown },
  update: vi.fn(),
  confirm: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const from = (tabela: string) => {
    const resposta = () =>
      Promise.resolve(
        tabela === "profiles"
          ? mocks.perfis
          : {
              data: tabela === "ocorrencias" ? mocks.ocorrencias : [],
              error: null,
            },
      );
    const leitura: Record<string, unknown> = {};
    for (const m of ["select", "is", "eq", "order", "in"]) {
      leitura[m] = () => leitura;
    }
    leitura.limit = resposta;
    leitura.maybeSingle = () => Promise.resolve({ data: null, error: null });
    return { ...leitura, update: mocks.update };
  };
  return { supabase: { from } };
});
vi.mock("sonner", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => mocks.auth }));
vi.mock("@/hooks/common/useComments", () => ({
  useComments: () => ({ comments: [], isLoading: false }),
}));
vi.mock("@/hooks/security/useEntityHistory", () => ({
  useEntityHistory: () => ({ history: [], isLoading: false }),
}));
vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({ uploading: false }),
}));

import Ocorrencias from "@/pages/Ocorrencias";
import { lerFila } from "@/lib/filaPendencias";

const base = {
  tipo_ocorrencia: "atraso",
  acao_tomada: null,
  prioridade: "media",
  resolvida: false,
  data_resolucao: null,
  created_at: "2026-12-05T10:00:00Z",
  coleta_id: null,
  entrega_id: null,
  fotos_urls: null,
  coleta: null,
  entrega: null,
};
const MINHA = {
  ...base,
  id: "o-1",
  descricao: "Caminhão atrasou",
  responsavel_id: "eu",
};
const ALHEIA = {
  ...base,
  id: "o-2",
  descricao: "Caixa amassada",
  responsavel_id: "bia",
};
const SEM_DONO = {
  ...base,
  id: "o-3",
  descricao: "Cliente ausente",
  responsavel_id: null,
};

function renderPagina(entrada = "/ocorrencias") {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[entrada]}>
          <Routes>
            <Route path="/ocorrencias/:id?" element={<Ocorrencias />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function abrirMenu(descricao: string) {
  await screen.findByText(descricao);
  const cartao = screen.getByText(descricao).closest(".card-interactive");
  const gatilho = cartao?.querySelector(
    '[aria-label="Ações da ocorrência"]',
  ) as HTMLElement;
  fireEvent.keyDown(gatilho, { key: "Enter" });
  await screen.findByRole("menuitem", { name: /^ver$/i });
}

async function escolher(nome: string) {
  fireEvent.keyDown(
    await screen.findByRole("combobox", { name: "Responsável" }),
    { key: "Enter" },
  );
  fireEvent.click(await screen.findByRole("option", { name: nome }));
}

function montarUpdate(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  mocks.update.mockReturnValue({ eq });
  return eq;
}

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.auth = { user: { id: "eu" }, isAdmin: false };
  mocks.ocorrencias = [MINHA, ALHEIA, SEM_DONO];
  mocks.perfis = {
    data: [
      { id: "bia", full_name: "Bia Souza", email: null },
      { id: "eu", full_name: "Eu Mesmo", email: null },
    ],
    error: null,
  };
});

describe("Ocorrências: responsável (usuário comum)", () => {
  it("mostra 'Você' e não expõe o nome alheio nem a ação de atribuir", async () => {
    renderPagina();
    expect(await screen.findByText("Responsável: Você")).toBeInTheDocument();
    expect(
      screen.getByText("Responsável: Outra pessoa da equipe"),
    ).toBeInTheDocument();
    await abrirMenu("Cliente ausente");
    expect(
      screen.queryByRole("menuitem", { name: /responsável/i }),
    ).not.toBeInTheDocument();
  });

  it("'Minhas ocorrências' filtra e volta ao desligar", async () => {
    renderPagina();
    const filtro = await screen.findByRole("button", {
      name: "Minhas ocorrências",
    });
    fireEvent.click(filtro);
    expect(filtro).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Caminhão atrasou")).toBeInTheDocument();
    expect(screen.queryByText("Caixa amassada")).not.toBeInTheDocument();
    expect(screen.queryByText("Cliente ausente")).not.toBeInTheDocument();
    fireEvent.click(filtro);
    expect(screen.getByText("Caixa amassada")).toBeInTheDocument();
  });

  it("filtro sem nenhuma minha diz isso, não 'nenhum problema'", async () => {
    mocks.ocorrencias = [ALHEIA];
    renderPagina();
    fireEvent.click(
      await screen.findByRole("button", { name: "Minhas ocorrências" }),
    );
    expect(screen.getByText("Nenhuma ocorrência sua")).toBeInTheDocument();
  });

  it("sem a coluna no banco avisa e mantém a lista como antes", async () => {
    const semColuna: Record<string, unknown> = { ...MINHA };
    delete semColuna.responsavel_id;
    mocks.ocorrencias = [semColuna];
    mocks.auth = { user: { id: "eu" }, isAdmin: true };
    renderPagina();
    expect(await screen.findByText("Caminhão atrasou")).toBeInTheDocument();
    expect(
      screen.getByText(/atualização do banco de\s+dados ainda não foi/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Minhas ocorrências" }),
    ).not.toBeInTheDocument();
    await abrirMenu("Caminhão atrasou");
    expect(
      screen.queryByRole("menuitem", { name: /responsável/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: /resolver/i }),
    ).toBeInTheDocument();
  });
});

describe("Ocorrências: responsável (admin)", () => {
  beforeEach(() => {
    mocks.auth = { user: { id: "eu" }, isAdmin: true };
  });

  async function abrirDialogo(descricao = "Cliente ausente") {
    renderPagina();
    await abrirMenu(descricao);
    fireEvent.click(
      screen.getByRole("menuitem", { name: /(atribuir|trocar) responsável/i }),
    );
  }

  it("vê o nome do responsável na lista", async () => {
    renderPagina();
    expect(
      await screen.findByText("Responsável: Bia Souza"),
    ).toBeInTheDocument();
  });

  it("atribui pelo formulário com count exact", async () => {
    const eq = montarUpdate({ error: null, count: 1 });
    await abrirDialogo();
    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    await escolher("Bia Souza");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Responsável definido!"),
    );
    expect(mocks.update).toHaveBeenCalledWith(
      { responsavel_id: "bia" },
      { count: "exact" },
    );
    expect(eq).toHaveBeenCalledWith("id", "o-3");
    expect(
      screen.queryByText("Responsável pela ocorrência"),
    ).not.toBeInTheDocument();
  });

  it("zero linhas gravadas vira erro e o diálogo continua aberto", async () => {
    montarUpdate({ error: null, count: 0 });
    await abrirDialogo();
    await escolher("Bia Souza");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        expect.stringContaining("Definir o responsável"),
      ),
    );
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText("Responsável pela ocorrência")).toBeInTheDocument();
  });

  it("remover pede confirmação antes de gravar null", async () => {
    const eq = montarUpdate({ error: null, count: 1 });
    await abrirDialogo("Caixa amassada");
    fireEvent.click(
      await screen.findByRole("button", { name: "Remover responsável" }),
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({ verb: "Remover" }),
    );
    await mocks.confirm.mock.calls[0][0].onConfirm();
    expect(mocks.update).toHaveBeenCalledWith(
      { responsavel_id: null },
      { count: "exact" },
    );
    expect(eq).toHaveBeenCalledWith("id", "o-2");
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Responsável removido!"),
    );
  });

  it("sem internet a atribuição entra na fila do aparelho", async () => {
    await abrirDialogo();
    await escolher("Bia Souza");
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    // Como no navegador: o evento também avisa o `onlineManager` do
    // TanStack Query, que por padrão pausaria a mutação sem chamar a fila.
    window.dispatchEvent(new Event("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(lerFila()).toHaveLength(1));
    expect(lerFila()[0]).toMatchObject({
      type: "update",
      entity: "ocorrencias",
      data: { id: "o-3", responsavel_id: "bia" },
    });
    expect(mocks.update).not.toHaveBeenCalled();
    online.mockRestore();
    window.dispatchEvent(new Event("online"));
  });

  it("falha ao listar pessoas mostra erro com nova tentativa", async () => {
    mocks.perfis = { data: [], error: new Error("negado") };
    await abrirDialogo();
    expect(
      await screen.findByText(
        "Não foi possível carregar a lista de pessoas.",
        undefined,
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tentar de novo" }),
    ).toBeInTheDocument();
  });

  it("lista de pessoas vazia é dita com clareza", async () => {
    mocks.perfis = { data: [], error: null };
    await abrirDialogo();
    expect(
      await screen.findByText("Nenhuma pessoa encontrada."),
    ).toBeInTheDocument();
  });

  it("a ficha atualiza o responsável depois de atribuir", async () => {
    montarUpdate({ error: null, count: 1 });
    renderPagina();
    await abrirMenu("Cliente ausente");
    fireEvent.click(screen.getByRole("menuitem", { name: /^ver$/i }));
    expect(await screen.findByText("Sem responsável")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Atribuir responsável" }),
    );
    await escolher("Bia Souza");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Trocar responsável" }),
      ).toBeInTheDocument(),
    );
    expect(screen.queryByText("Sem responsável")).not.toBeInTheDocument();
  });
});
