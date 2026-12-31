import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { TooltipProvider } from "@/components/ui/tooltip";

// UPDATE em ocorrencias é só para admin. Sem { count: "exact" } o RLS que esconde a
// linha responde sucesso com zero linhas e a tela avisava "Resolvida!" / "Ocorrência
// atualizada!" sem ter gravado nada.

const { historico, updateMock, insertMock, rpcMock, toastSuccess, toastError } =
  vi.hoisted(() => ({
    historico: { history: [], isLoading: false },
    updateMock: vi.fn(),
    insertMock: vi.fn(),
    rpcMock: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
  }));

const OCORRENCIA = {
  id: "o-1",
  tipo_ocorrencia: "atraso",
  descricao: "Caminhão atrasou",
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

vi.mock("@/integrations/supabase/client", () => {
  const from = (tabela: string) => {
    const dados = tabela === "ocorrencias" ? [OCORRENCIA] : [];
    const leitura: Record<string, unknown> = {};
    const resposta = () => Promise.resolve({ data: dados, error: null });
    for (const m of ["select", "is", "eq", "order", "in"]) {
      leitura[m] = () => leitura;
    }
    leitura.limit = resposta;
    leitura.maybeSingle = () => Promise.resolve({ data: null, error: null });
    return { ...leitura, update: updateMock, insert: insertMock };
  };
  return { supabase: { from, rpc: rpcMock } };
});

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/common/ConfirmProvider", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/components/common/ConfirmProvider")
  >()),
  useConfirm: () => ({ confirm: vi.fn() }),
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: false }),
}));
vi.mock("@/hooks/common/useComments", () => ({
  useComments: () => ({
    comments: [],
    addComment: vi.fn(),
    deleteComment: vi.fn(),
    isLoading: false,
  }),
}));
vi.mock("@/hooks/security/useEntityHistory", () => ({
  useEntityHistory: () => historico,
}));
vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({ uploading: false }),
}));

import Ocorrencias from "./Ocorrencias";

/** update(valores, opcoes) -> { eq, in } que resolve com o resultado dado. */
function montarUpdate(resultado: { error?: unknown; count?: number | null }) {
  const eq = vi.fn(() => Promise.resolve(resultado));
  const emLote = vi.fn(() => Promise.resolve(resultado));
  updateMock.mockReturnValue({ eq, in: emLote });
  return { eq, emLote };
}

function renderPagina(entrada = "/ocorrencias") {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[entrada]}>
          <Ocorrencias />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function abrirMenuDaLinha() {
  await screen.findByText("Caminhão atrasou");
  const gatilho = screen
    .getAllByRole("button")
    .find((b) => b.querySelector("svg.lucide-ellipsis-vertical"));
  if (!gatilho) throw new Error("menu da linha não encontrado");
  fireEvent.keyDown(gatilho, { key: "Enter" });
}

describe("Ocorrencias — escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ data: [], error: null });
  });

  it("Resolver exige solução e avisa sucesso só após a RPC", async () => {
    renderPagina();

    await abrirMenuDaLinha();
    fireEvent.click(await screen.findByRole("menuitem", { name: /resolver/i }));
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalledWith(
      "ocorrencia_encerrar",
      expect.anything(),
    );
    fireEvent.change(screen.getByLabelText("Solução aplicada"), {
      target: { value: "  Cliente avisado e entrega reagendada.  " },
    });
    fireEvent.click(screen.getByRole("button", { name: /^encerrar$/i }));

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("Ocorrência encerrada!"),
    );
    expect(rpcMock).toHaveBeenCalledWith("ocorrencia_encerrar", {
      p_ocorrencia_id: "o-1",
      p_solucao: "Cliente avisado e entrega reagendada.",
    });
    expect(updateMock).not.toHaveBeenCalled();
    expect(toastError).not.toHaveBeenCalled();
  });

  it("Resolver sem gravar na RPC avisa falha e não avisa sucesso", async () => {
    rpcMock.mockImplementation((nome: string) =>
      Promise.resolve({
        data: [],
        error:
          nome === "ocorrencia_encerrar"
            ? { message: "ocorrencia_nao_encontrada" }
            : null,
      }),
    );
    renderPagina();

    await abrirMenuDaLinha();
    fireEvent.click(await screen.findByRole("menuitem", { name: /resolver/i }));
    fireEvent.change(screen.getByLabelText("Solução aplicada"), {
      target: { value: "Cliente avisado e entrega reagendada." },
    });
    fireEvent.click(screen.getByRole("button", { name: /^encerrar$/i }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "Erro ao encerrar: ocorrencia_nao_encontrada",
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(updateMock).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it.each(["", "   ", "123456789"])(
    "Resolver rejeita solução inválida %j sem chamar a RPC",
    async (solucao) => {
      renderPagina();
      await abrirMenuDaLinha();
      fireEvent.click(
        await screen.findByRole("menuitem", { name: /resolver/i }),
      );
      fireEvent.change(screen.getByLabelText("Solução aplicada"), {
        target: { value: solucao },
      });
      fireEvent.click(screen.getByRole("button", { name: /^encerrar$/i }));
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Descreva a solução com pelo menos 10 letras.",
      );
      expect(rpcMock).not.toHaveBeenCalledWith(
        "ocorrencia_encerrar",
        expect.anything(),
      );
      expect(updateMock).not.toHaveBeenCalled();
      expect(toastSuccess).not.toHaveBeenCalled();
    },
  );

  it("Resolver em lote com count 0 avisa falha e não avisa sucesso", async () => {
    const { emLote } = montarUpdate({ error: null, count: 0 });
    renderPagina();

    await screen.findByText("Caminhão atrasou");
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    fireEvent.click(await screen.findByRole("button", { name: /resolver/i }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringContaining("Resolver as ocorrências"),
      ),
    );
    expect(emLote).toHaveBeenCalledWith("id", ["o-1"]);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("Salvar a edição com count 0 avisa falha e não avisa sucesso", async () => {
    montarUpdate({ error: null, count: 0 });
    renderPagina();

    await abrirMenuDaLinha();
    fireEvent.click(await screen.findByRole("menuitem", { name: /editar/i }));
    fireEvent.click(await screen.findByRole("button", { name: /salvar/i }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        expect.stringContaining("Atualizar a ocorrência"),
      ),
    );
    expect(updateMock).toHaveBeenCalledWith(expect.any(Object), {
      count: "exact",
    });
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("Salvar a edição com count 1 avisa sucesso", async () => {
    montarUpdate({ error: null, count: 1 });
    renderPagina();

    await abrirMenuDaLinha();
    fireEvent.click(await screen.findByRole("menuitem", { name: /editar/i }));
    fireEvent.click(await screen.findByRole("button", { name: /salvar/i }));

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("Ocorrência atualizada!"),
    );
    expect(toastError).not.toHaveBeenCalled();
  });

  it("Registrar sem tipo mostra o erro do schema e nao chama o banco", async () => {
    renderPagina("/ocorrencias?nova-ocorrencia=1");
    expect(await screen.findByText("Nova Ocorrência")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /registrar/i }));
    expect(
      await screen.findByText(/Tipo de ocorrência: Selecione um tipo/),
    ).toBeInTheDocument();
    expect(insertMock).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText("Nova Ocorrência")).toBeInTheDocument();
  });
});

describe("Ocorrencias — aba Histórico", () => {
  it("diz que está carregando em vez de afirmar que não há histórico", async () => {
    historico.isLoading = true;
    render(
      <QueryClientProvider client={makeQueryClient()}>
        <TooltipProvider>
          <MemoryRouter initialEntries={["/ocorrencias"]}>
            <Routes>
              <Route path="/ocorrencias/:id?" element={<Ocorrencias />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );

    await abrirMenuDaLinha();
    fireEvent.click(await screen.findByRole("menuitem", { name: /^ver$/i }));
    fireEvent.mouseDown(await screen.findByRole("tab", { name: /histórico/i }));

    expect(
      await screen.findByText("Carregando histórico..."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nenhum histórico")).not.toBeInTheDocument();
    historico.isLoading = false;
  });
});
