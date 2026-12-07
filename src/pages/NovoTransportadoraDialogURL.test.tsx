import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import Transportadoras from "./Transportadoras";

// Etapa 084 do PLANO_UX_NAVEGACAO_200_ETAPAS: os quatro casos do lote 1.
// Aqui a tela e a de Transportadoras, cujo modal de cadastro mora na URL
// (?nova-transportadora) desde a etapa 065.

// A sidebar (via MainLayout) consulta o onboarding; aqui so a acao importa.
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
  // A listagem fica vazia: o teste olha o modal, nao os registros.
  const cadeia: Record<string, unknown> = {};
  const encadeado = () => {
    cadeia.select = () => cadeia;
    cadeia.is = () => cadeia;
    // useSmartAlerts (via MainLayout) encadeia `.not(...)` antes do `.limit()`.
    cadeia.not = () => cadeia;
    cadeia.order = () => cadeia;
    cadeia.limit = () => Promise.resolve({ data: [], error: null });
    return cadeia;
  };
  return {
    supabase: {
      from: encadeado,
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

let caminhoAtual = "";
function SondaRota() {
  const { pathname, search } = useLocation();
  // Guardar a rota numa variavel de teste e o jeito de checar a URL aqui.
  // eslint-disable-next-line react-hooks/globals
  caminhoAtual = pathname + search;
  return null;
}

// O jsdom nao implementa scrollTo, e o layout chama isso ao montar.
beforeAll(() => {
  Element.prototype.scrollTo = () => {};
});

function montar(entrada: string) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <ConfirmProvider>
        <MemoryRouter initialEntries={[entrada]}>
          <Transportadoras />
          <SondaRota />
        </MemoryRouter>
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

describe("Transportadoras: modal na URL (etapa 084)", () => {
  afterEach(cleanup);

  it("abre o formulario quando a URL traz ?nova-transportadora", async () => {
    montar("/transportadoras?nova-transportadora=1");
    expect(await screen.findByText("Nova Transportadora")).toBeInTheDocument();
  });

  it("nao abre nada sem o parametro na URL", async () => {
    montar("/transportadoras");
    await waitFor(() => expect(caminhoAtual).toBe("/transportadoras"));
    expect(screen.queryByText("Nova Transportadora")).not.toBeInTheDocument();
  });

  it("Esc sem dados fecha sem perguntar e devolve o foco ao gatilho", async () => {
    montar("/transportadoras?nova-transportadora=1");
    const titulo = await screen.findByText("Nova Transportadora");
    const dialogo = titulo.closest('[role="dialog"]') as HTMLElement;
    // O gatilho e o botao "Nova" da barra de acoes. Ele nao esta no aria-hidden do
    // modal, entao consultar pela role funciona enquanto o modal esta aberto.
    const gatilho = Array.from(
      document.querySelectorAll<HTMLButtonElement>("button"),
    ).find((b) => b.textContent?.trim().endsWith("Nova"));
    expect(dialogo).not.toBeNull();
    expect(gatilho).toBeTruthy();

    fireEvent.keyDown(dialogo, { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /Nova Transportadora/i })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(gatilho));
  });

  it("link direto com query mantem o parametro visivel na rota", async () => {
    montar("/transportadoras?transportadora=abc");
    await waitFor(() =>
      expect(caminhoAtual).toBe("/transportadoras?transportadora=abc"),
    );
    expect(screen.queryByText("Nova Transportadora")).not.toBeInTheDocument();
  });
});
