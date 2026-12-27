import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { chaveDoRascunho, gravarRascunho } from "@/lib/rascunhoFluxo";

/**
 * Etapa 106 do plano de UX: os quatro casos do fluxo com rascunho na cotação.
 *
 * O hook genérico (`useRascunhoFluxo`) já tem teste próprio; aqui o que se
 * exercita é a ligação com a tela — o que o operador digita é o que fica
 * guardado, e nada volta sozinho ao reabrir (etapas 090, 093 e 094).
 */

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-teste" } }),
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));
vi.mock("@/hooks/logistics/useTransportadoraRotas", () => ({
  useTransportadoraRotas: () => ({ searchRoutes: vi.fn() }),
}));
vi.mock("@/hooks/logistics/useCotacoesMulticanal", () => ({
  useCotacoesMulticanal: () => ({
    cotacoes: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    createCotacao: vi.fn(),
    updateCotacao: vi.fn(),
    selectCotacao: vi.fn(),
  }),
}));
vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({ getQuotationAsync: vi.fn() }),
}));
vi.mock("@/hooks/logistics/useMelhorEnvio", () => ({
  useMelhorEnvio: () => ({
    calcularFrete: { mutateAsync: vi.fn() },
    integracaoAtiva: false,
    meAvailable: false,
  }),
}));
vi.mock("@/hooks/logistics/useLalamoveOrders", () => ({
  useLalamoveOrders: () => ({ getQuotation: { mutateAsync: vi.fn() } }),
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [] }),
}));
vi.mock("@/hooks/integrations/useEvolutionWhatsApp", () => ({
  useEvolutionWhatsApp: () => ({ sendCotacao: vi.fn(), instancias: { data: [] } }),
}));
vi.mock("@/hooks/integrations/useCotacaoEmail", () => ({
  useCotacaoEmail: () => ({ sendCotacaoEmail: vi.fn() }),
}));
vi.mock("@/hooks/integrations/useGeocoding", () => ({
  useGeocoding: () => ({ geocodeAddress: vi.fn() }),
}));
vi.mock("@/components/freight/NexusCoverageMap", () => ({
  NexusCoverageMap: () => null,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({}) }) }) },
}));

import CotacaoMultiCanal from "./CotacaoMultiCanal";

function render(ui: ReactElement) {
  return rtlRender(
    <MemoryRouter>
      <ConfirmProvider>{ui}</ConfirmProvider>
    </MemoryRouter>,
    { wrapper: withQuery() },
  );
}

const RASCUNHO = {
  origemEstado: "SP",
  destinoEstado: "PE",
  origemCidade: "São Paulo",
  destinoCidade: "Recife",
  origemCep: "01001000",
  destinoCep: "50010000",
  pesoKg: "15",
  volumes: "1",
  valorMercadoria: "",
  destinatarioDoc: "",
  tipoFrete: "1",
  modal: "R",
  medidasCm: { comprimento: "", largura: "", altura: "" },
};

const cidadeOrigem = () =>
  screen.getByPlaceholderText("Ex: São Paulo") as HTMLInputElement;

const avisoDeRetomada = () => screen.queryByText("Cotação começada");

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
});

describe("CotacaoMultiCanal — rascunho da cotação", () => {
  it("o que foi digitado vira rascunho guardado por usuário", async () => {
    render(<CotacaoMultiCanal />);

    fireEvent.change(cidadeOrigem(), { target: { value: "São Paulo" } });

    await waitFor(
      () => {
        const guardado = window.localStorage.getItem(
          chaveDoRascunho("cotacao-multicanal", "u-teste"),
        );
        expect(JSON.parse(guardado ?? "{}").dados?.origemCidade).toBe(
          "São Paulo",
        );
      },
      { timeout: 5_000 },
    );
  });

  it("reabrir a tela com rascunho avisa, mas não preenche nada sozinho", async () => {
    gravarRascunho("cotacao-multicanal", "u-teste", { ...RASCUNHO });
    render(<CotacaoMultiCanal />);

    expect(await screen.findByText("Cotação começada")).toBeVisible();
    expect(cidadeOrigem().value).toBe("");
  });

  it("Continuar de onde parei repõe origem e destino", async () => {
    gravarRascunho("cotacao-multicanal", "u-teste", { ...RASCUNHO });
    render(<CotacaoMultiCanal />);
    await screen.findByText("Cotação começada");

    fireEvent.click(
      screen.getByRole("button", { name: /Continuar de onde parei/i }),
    );

    await waitFor(() => expect(cidadeOrigem().value).toBe("São Paulo"));
    expect(
      (screen.getByPlaceholderText("Ex: Recife") as HTMLInputElement).value,
    ).toBe("Recife");
    expect(avisoDeRetomada()).toBeNull();
  });

  it("Começar do zero apaga o rascunho e mantém o formulário limpo", async () => {
    gravarRascunho("cotacao-multicanal", "u-teste", { ...RASCUNHO });
    render(<CotacaoMultiCanal />);
    await screen.findByText("Cotação começada");

    fireEvent.click(screen.getByRole("button", { name: /Começar do zero/i }));

    await waitFor(() =>
      expect(
        window.localStorage.getItem(
          chaveDoRascunho("cotacao-multicanal", "u-teste"),
        ),
      ).toBeNull(),
    );
    expect(cidadeOrigem().value).toBe("");
    expect(avisoDeRetomada()).toBeNull();
  });
});

