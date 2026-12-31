import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { makeQueryClient } from "@/test/renderWithQuery";

// E106: o banco recusa de quem não tem alçada mudar valor ou andamento da
// devolução. A tela não pode oferecer o que só daria erro, nem mandar o valor.
const mocks = vi.hoisted(() => ({
  isAdmin: false,
  create: vi.fn(),
  update: vi.fn(),
  updateStatus: vi.fn(),
  item: {
    id: "r1",
    motivo: "Avaria",
    status: "pendente",
    prioridade: "media",
    valor_estorno: 150,
    created_at: "2026-12-30T12:00:00Z",
    clientes: null,
    entregas: null,
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: mocks.isAdmin, user: { id: "u1" }, roles: [] }),
}));
vi.mock("@/hooks/logistics/useLogisticaReversaReal", () => ({
  useLogisticaReversaReal: () => ({
    list: {
      data: [mocks.item],
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    },
    create: { mutate: mocks.create, isPending: false },
    update: { mutate: mocks.update, isPending: false },
    updateStatus: { mutate: mocks.updateStatus, isPending: false },
  }),
  useVinculosReversa: () => ({
    clientes: { data: [], isLoading: false, isError: false },
    entregas: { data: [], isLoading: false, isError: false },
  }),
}));
vi.mock("@/hooks/logistics/useTaxaDevolucao", async (original) => ({
  ...(await original<object>()),
  useTaxaDevolucao: () => ({ data: undefined, isLoading: false, isError: false }),
}));
vi.mock("@/components/rodonaves/RTERetiradaUnidade", () => ({
  RTERetiradaUnidade: () => null,
}));
vi.mock("@/components/common/ConfirmProvider", async (original) => ({
  ...(await original<object>()),
  useConfirm: () => ({ confirm: vi.fn(), confirmDelete: vi.fn() }),
}));

import LogisticaReversa from "./LogisticaReversa";

async function abrirMenu() {
  render(
    <MemoryRouter>
      <QueryClientProvider client={makeQueryClient()}>
        <TooltipProvider>
          <LogisticaReversa />
        </TooltipProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const [gatilho] = await screen.findAllByLabelText("Ações da solicitação");
  fireEvent.pointerDown(gatilho, { button: 0, ctrlKey: false, pointerType: "mouse" });
  return screen.findByRole("menuitem", { name: /editar/i });
}

// Por texto: em jsdom o menu que acabou de fechar ainda esconde o diálogo da
// árvore de acessibilidade.
const salvar = () => fireEvent.click(screen.getByText("Salvar alterações"));

describe("LogisticaReversa: alçada financeira", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sem alçada: cancela, mas não aprova nem muda andamento", async () => {
    mocks.isAdmin = false;
    await abrirMenu();
    expect(screen.queryByRole("menuitem", { name: /aprovar/i })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /recebido/i })).toBeNull();
    expect(screen.getByRole("menuitem", { name: /cancelar/i })).toBeInTheDocument();
  });

  it("sem alçada: edita sem tocar no valor já lançado", async () => {
    mocks.isAdmin = false;
    fireEvent.click(await abrirMenu());
    expect(await screen.findByLabelText(/valor de estorno/i)).toBeDisabled();
    salvar();
    expect(mocks.update).toHaveBeenCalledTimes(1);
    // O gatilho recusa qualquer diferença: o valor volta igual ao que estava.
    expect(mocks.update.mock.calls[0][0].dados.valor_estorno).toBe(150);
  });

  it("com alçada: aprova e pode alterar o valor", async () => {
    mocks.isAdmin = true;
    const editar = await abrirMenu();
    expect(screen.getByRole("menuitem", { name: /aprovar/i })).toBeInTheDocument();
    fireEvent.click(editar);
    fireEvent.change(await screen.findByLabelText(/valor de estorno/i), {
      target: { value: "200,00" },
    });
    salvar();
    expect(mocks.update.mock.calls[0][0].dados.valor_estorno).toBe(200);
  });
});
