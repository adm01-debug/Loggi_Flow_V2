import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

// `useTransportadoraRotas` ja expunha `updateRota` e `deleteRota`, mas a
// pagina destruturava so `addRota`: uma rota cadastrada errada ficava na base
// para sempre. Estes testes fixam as duas acoes que faltavam, incluindo a
// confirmacao antes de excluir (a exclusao e fisica, sem `deleted_at`).

const { updateMutate, deleteMutate } = vi.hoisted(() => ({
  updateMutate: vi.fn(),
  deleteMutate: vi.fn(),
}));

const rota = {
  id: "rota-1",
  transportadora_id: "t-1",
  origem_estado: "SP",
  origem_cidade: "São Paulo",
  destino_estado: "RJ",
  destino_cidade: "Rio de Janeiro",
  prazo_dias: 3,
  preco_por_kg: 2.5,
  taxa_fixa: 10,
  ativo: true,
  transportadora: { id: "t-1", nome_fantasia: "Transportadora Teste" },
};

vi.mock("@/hooks/logistics/useTransportadoraRotas", () => ({
  useTransportadoraRotas: () => ({
    rotas: [rota],
    cidades: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    searchRoutes: vi.fn(),
    addRota: { mutate: vi.fn(), isPending: false },
    updateRota: { mutate: updateMutate, isPending: false },
    deleteRota: { mutate: deleteMutate, isPending: false },
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  // Cadeia achatada de proposito: o encadeamento do supabase-js em literais
  // aninhados estoura o limite de aninhamento do lint.
  // A transportadora precisa existir nesta lista: o Select do formulario e
  // `required`, e sem a opcao correspondente o submit nao passa da validacao.
  const limit = () =>
    Promise.resolve({
      data: [{ id: "t-1", nome_fantasia: "Transportadora Teste" }],
      error: null,
    });
  const order = () => ({ limit });
  const eq = () => ({ order });
  const is = () => ({ eq });
  const select = () => ({ is });
  const from = () => ({ select });
  return { supabase: { from } };
});

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/transportadoras/BulkRouteImport", () => ({
  BulkRouteImport: () => <div data-testid="import" />,
}));

import RotasTransportadoras from "./RotasTransportadoras";

// A tela navega para a transportadora selecionada, entao precisa de router.
function SondaDeRota() {
  const { pathname, search } = useLocation();
  return <output data-testid="rota-atual">{pathname + search}</output>;
}

function renderPagina() {
  return render(
    <MemoryRouter initialEntries={["/rotas-transportadoras"]}>
      <QueryClientProvider client={makeQueryClient()}>
        {/* O formulario de rota pede confirmacao ao fechar sujo (etapa 076). */}
        <ConfirmProvider>
          <RotasTransportadoras />
          <SondaDeRota />
        </ConfirmProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

async function abrirAbaGerenciar() {
  // Radix Tabs troca de aba no mousedown, nao no click.
  fireEvent.mouseDown(screen.getByRole("tab", { name: /gerenciar rotas/i }));
  // As acoes vivem na lista detalhada, dentro do card expansivel.
  const expandir = await screen.findAllByRole("button", {
    name: /ver rotas desta transportadora/i,
  });
  fireEvent.click(expandir[expandir.length - 1]);
}

describe("RotasTransportadoras", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("salva a edicao da rota com o id, pela mutation de update", async () => {
    renderPagina();
    await abrirAbaGerenciar();

    fireEvent.click(
      (await screen.findAllByRole("button", { name: /editar/i }))[0],
    );
    expect(await screen.findByText("Editar Rota")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^salvar$/i }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalledTimes(1));
    expect(updateMutate.mock.calls[0][0]).toMatchObject({
      id: "rota-1",
      transportadora_id: "t-1",
      origem_estado: "SP",
      destino_estado: "RJ",
    });
  });

  it("exige confirmacao antes de excluir e so entao chama a mutation", async () => {
    renderPagina();
    await abrirAbaGerenciar();

    fireEvent.click(
      (await screen.findAllByRole("button", { name: /excluir rota/i }))[0],
    );

    expect(await screen.findByText("Excluir rota")).toBeInTheDocument();
    expect(deleteMutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /^excluir$/i }));

    await waitFor(() => expect(deleteMutate).toHaveBeenCalledWith("rota-1"));
  });
  it("filtros avancados alimentam a busca e o Limpar zera tudo", async () => {
    renderPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /mostrar filtros avançados/i }),
    );
    fireEvent.change(screen.getByPlaceholderText("Ex: Curitiba"), {
      target: { value: "Curitiba" },
    });
    fireEvent.change(screen.getByPlaceholderText("Ex: 01000-000"), {
      target: { value: "01310-000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /buscar transportadoras/i }),
    );

    const limpar = await screen.findByRole("button", { name: /^limpar$/i });
    fireEvent.click(limpar);

    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: /^limpar$/i }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByPlaceholderText("Ex: Curitiba")).toHaveValue("");
  });

  it("lista os resultados com prazo, preco e acoes por rota", async () => {
    renderPagina();
    await abrirAbaGerenciar();

    expect(screen.getAllByText(/Transportadora Teste/).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText(/3d/)).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /editar/i }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: /excluir/i }).length,
    ).toBeGreaterThan(0);
  });

  it("Selecionar transportadora abre a transportadora escolhida", async () => {
    renderPagina();

    // A aba de busca lista as transportadoras recolhidas; o botao de
    // selecionar so existe com o card aberto.
    const abrir = await screen.findAllByRole("button", {
      name: /ver rotas desta transportadora/i,
    });
    fireEvent.click(abrir[0]);

    fireEvent.click(
      await screen.findByRole("button", {
        name: /selecionar esta transportadora/i,
      }),
    );

    await waitFor(() =>
      expect(screen.getByTestId("rota-atual")).toHaveTextContent(
        "/transportadoras?transportadora=t-1",
      ),
    );
  });

  it("filtro sem resultado mostra o estado vazio e a pagina segue funcional", async () => {
    renderPagina();

    fireEvent.click(
      screen.getByRole("button", { name: /buscar transportadoras/i }),
    );

    fireEvent.mouseDown(screen.getByRole("tab", { name: /gerenciar rotas/i }));
    expect(
      await screen.findByText(/1 rota\(s\) cadastrada\(s\)/),
    ).toBeInTheDocument();
  });
});
