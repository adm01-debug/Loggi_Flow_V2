import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { TooltipProvider } from "@/components/ui/tooltip";

const { inserirComentario, excluirComentario, comentarios, toastSuccess } =
  vi.hoisted(() => ({
    inserirComentario: vi.fn(),
    excluirComentario: vi.fn(),
    comentarios: [] as Record<string, unknown>[],
    toastSuccess: vi.fn(),
  }));

vi.mock("@/integrations/supabase/client", () => {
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
  const ocorrencias = [
    { ...base, id: "o-1", descricao: "Caminhão atrasou" },
    { ...base, id: "o-2", descricao: "Caixa avariada" },
  ];
  const from = (tabela: string) => {
    let id: string | undefined;
    const dados = () => {
      if (tabela === "ocorrencias") return ocorrencias;
      return tabela === "comments" ? comentarios : [];
    };
    const resposta = () => Promise.resolve({ data: dados(), error: null });
    const leitura: Record<string, unknown> = {};
    for (const m of ["select", "is", "in"]) leitura[m] = () => leitura;
    leitura.eq = (coluna: string, valor: string) => {
      if (coluna === "id") id = valor;
      return leitura;
    };
    leitura.order = () => Object.assign(resposta(), leitura);
    leitura.limit = resposta;
    leitura.maybeSingle = () =>
      Promise.resolve({
        data: ocorrencias.find((o) => o.id === id) ?? null,
        error: null,
      });
    leitura.insert = (registro: unknown) => ({
      select: () => ({ single: () => inserirComentario(registro) }),
    });
    leitura.delete = () => ({
      eq: (_coluna: string, valor: string) => excluirComentario(valor),
    });
    return leitura;
  };
  return { supabase: { from } };
});

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: vi.fn() },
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
  useAuth: () => ({ user: { id: "u-1" }, isAdmin: false }),
}));
vi.mock("@/hooks/security/useEntityHistory", () => ({
  useEntityHistory: () => ({ history: [] }),
}));
vi.mock("@/hooks/data/useImageUpload", () => ({
  useImageUpload: () => ({ uploading: false }),
}));

import Ocorrencias from "./Ocorrencias";

function renderFicha() {
  const pagina = <Ocorrencias />;
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <TooltipProvider>
        <MemoryRouter initialEntries={["/ocorrencias/o-1"]}>
          <Routes>
            <Route path="/ocorrencias" element={pagina} />
            <Route path="/ocorrencias/:id" element={pagina} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

async function abrirComentarios() {
  await userEvent.click(
    await screen.findByRole("tab", { name: "Comentários" }),
  );
  return screen.findByPlaceholderText("Adicione um comentário...");
}

const botaoEnviar = (campo: HTMLElement) =>
  campo.nextElementSibling as HTMLButtonElement;

describe("Ocorrencias — comentários", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    comentarios.length = 0;
    inserirComentario.mockResolvedValue({ data: {}, error: null });
  });

  it("Ctrl+Enter grava o comentário na ocorrência aberta e limpa o campo", async () => {
    renderFicha();
    const campo = await abrirComentarios();

    await userEvent.type(campo, "  Motorista avisado  ");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    await waitFor(() => expect(campo).toHaveValue(""));
    expect(inserirComentario).toHaveBeenCalledWith({
      content: "Motorista avisado",
      entity_type: "ocorrencia",
      entity_id: "o-1",
      user_id: "u-1",
    });
    expect(toastSuccess).toHaveBeenCalledWith("Comentário adicionado!");
  });

  it("trava campo e botão enquanto envia", async () => {
    inserirComentario.mockReturnValue(new Promise(() => {}));
    renderFicha();
    const campo = await abrirComentarios();

    await userEvent.type(campo, "Cliente ciente");
    fireEvent.click(botaoEnviar(campo));

    await waitFor(() => expect(campo).toBeDisabled());
    expect(botaoEnviar(campo)).toBeDisabled();
    fireEvent.click(botaoEnviar(campo));
    expect(inserirComentario).toHaveBeenCalledTimes(1);
  });

  it("trava o botão de excluir enquanto exclui", async () => {
    comentarios.push({
      id: "c-1",
      content: "Comentário meu",
      user_id: "u-1",
      created_at: "2026-12-05T11:00:00Z",
    });
    excluirComentario.mockReturnValue(new Promise(() => {}));
    renderFicha();
    await abrirComentarios();

    const excluir = await screen.findByRole("button", {
      name: "Excluir comentário",
    });
    fireEvent.click(excluir);

    await waitFor(() => expect(excluir).toBeDisabled());
    expect(excluirComentario).toHaveBeenCalledWith("c-1");
  });

  it("não leva o rascunho de uma ocorrência para outra", async () => {
    renderFicha();
    await userEvent.type(await abrirComentarios(), "Rascunho da primeira");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const menus = screen
      .getAllByRole("button")
      .filter((b) => b.querySelector("svg.lucide-ellipsis-vertical"));
    fireEvent.keyDown(menus[1], { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Ver" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Caixa avariada",
    );
    expect(await abrirComentarios()).toHaveValue("");
  });
});
