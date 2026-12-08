import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

// UPDATE de `transportadoras` e so para admin e o SELECT vale para todos: com o
// RLS escondendo a linha o UPDATE casa zero linhas, o `error` vem nulo e a tela
// avisava "Excluido!" / "ativada(s)!" sem ter gravado nada.

const { toastMock, banco } = vi.hoisted(() => ({
  toastMock: vi.fn(),
  banco: {
    resultado: { error: null as unknown, count: 1 as number | null },
    updates: [] as Array<{ dados: unknown; opcoes: unknown }>,
  },
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
  toast: toastMock,
}));

vi.mock("@/hooks/ui/useOnboarding", () => ({
  useOnboarding: () => ({
    steps: [],
    completedSteps: [],
    progressPercentage: 0,
    isCompleted: false,
    isStepCompleted: () => false,
    completeStep: vi.fn(),
    showWizard: false,
    currentView: "welcome",
    setCurrentView: vi.fn(),
    dispensado: true,
    dismissWizard: vi.fn(),
    dispensarOnboarding: vi.fn(),
    fecharSemDispensar: vi.fn(),
    reabrirOnboarding: vi.fn(),
    openWizard: vi.fn(),
    isLoading: false,
    totalXpEarned: 0,
  }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u-1" },
    session: { access_token: "token" },
    profile: { nome: "Teste", role: "admin" },
    isLoading: false,
    isAdmin: true,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const linha = {
    id: "t-1",
    razao_social: "Rapido Ltda",
    nome_fantasia: "Rapido",
    homologada: false,
    deleted_at: null,
  };
  const leitura = () => {
    const cadeia: Record<string, unknown> = {};
    cadeia.select = () => cadeia;
    cadeia.is = () => cadeia;
    cadeia.not = () => cadeia;
    cadeia.order = () => cadeia;
    cadeia.limit = () => Promise.resolve({ data: [linha], error: null });
    return cadeia;
  };
  const escrita = {
    update: (dados: unknown, opcoes: unknown) => {
      banco.updates.push({ dados, opcoes });
      const cadeia: Record<string, unknown> = {};
      cadeia.eq = () => Promise.resolve(banco.resultado);
      cadeia.in = () => {
        const filtrada: Record<string, unknown> = {};
        filtrada.not = () => Promise.resolve(banco.resultado);
        filtrada.then = (aceita: (v: unknown) => unknown) =>
          Promise.resolve(banco.resultado).then(aceita);
        return filtrada;
      };
      return cadeia;
    },
  };
  return {
    supabase: {
      from: () => Object.assign(leitura(), escrita),
      rpc: () => Promise.resolve({ data: [], error: null }),
      channel: () => {
        const canal: Record<string, unknown> = {};
        canal.on = () => canal;
        canal.subscribe = () => canal;
        return canal;
      },
      removeChannel: () => {},
      functions: { invoke: () => Promise.resolve({ data: null, error: null }) },
    },
  };
});

import Transportadoras from "./Transportadoras";

beforeAll(() => {
  Element.prototype.scrollTo = () => {};
});

beforeEach(() => {
  vi.clearAllMocks();
  banco.resultado = { error: null, count: 1 };
  banco.updates = [];
});

afterEach(cleanup);

function montar() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <ConfirmProvider>
        <MemoryRouter initialEntries={["/transportadoras"]}>
          <Transportadoras />
        </MemoryRouter>
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

async function selecionarLinha() {
  await screen.findByText("Rapido");
  fireEvent.click(screen.getAllByRole("checkbox")[0]);
}

async function pedirExclusao() {
  await screen.findByText("Rapido");
  // O menu da linha mora no card; a sidebar tambem tem menus.
  const card = screen.getByText("Rapido").closest(".group") as HTMLElement;
  const gatilho = within(card)
    .getAllByRole("button")
    .find((b) => b.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(gatilho, { key: "Enter" });
  fireEvent.click(await screen.findByText("Excluir"));
  fireEvent.click(await screen.findByRole("button", { name: "Excluir" }));
}

function titulosDeToast() {
  return toastMock.mock.calls.map((c) => (c[0] as { title: string }).title);
}

describe("Transportadoras: escrita sem efeito nao vira sucesso", () => {
  it("excluir: zero linhas afetadas avisa erro e nao 'Excluido!'", async () => {
    banco.resultado = { error: null, count: 0 };
    montar();
    await pedirExclusao();

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(titulosDeToast()).toEqual([
      "Não foi possível excluir a transportadora",
    ]);
    expect(banco.updates[0].opcoes).toEqual({ count: "exact" });
  });

  it("excluir: linha gravada continua avisando sucesso", async () => {
    montar();
    await pedirExclusao();

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(toastMock.mock.calls[0][0]).toMatchObject({
      description: "Excluído!",
    });
  });

  it("desativar em lote: zero linhas afetadas avisa erro e nao 'desativada(s)!'", async () => {
    banco.resultado = { error: null, count: 0 };
    montar();
    await selecionarLinha();
    fireEvent.click(await screen.findByRole("button", { name: /^Desativar$/ }));
    const botoes = await screen.findAllByRole("button", { name: /Desativar/ });
    fireEvent.click(botoes[botoes.length - 1]);

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(titulosDeToast()).toEqual([
      "Não foi possível alterar a homologação das transportadoras",
    ]);
  });

  it("ativar em lote: zero linhas afetadas avisa erro quando havia nao homologada", async () => {
    banco.resultado = { error: null, count: 0 };
    montar();
    await selecionarLinha();
    fireEvent.click(await screen.findByRole("button", { name: /^Ativar$/ }));

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(titulosDeToast()).toEqual([
      "Não foi possível alterar a homologação das transportadoras",
    ]);
  });

  it("ativar em lote: linhas gravadas avisam sucesso", async () => {
    montar();
    await selecionarLinha();
    fireEvent.click(await screen.findByRole("button", { name: /^Ativar$/ }));

    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(toastMock.mock.calls[0][0]).toMatchObject({ title: "Sucesso" });
  });
});
