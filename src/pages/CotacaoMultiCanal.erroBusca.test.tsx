import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import CotacaoMultiCanal from "./CotacaoMultiCanal";

// Etapa 128 do plano de contratos: a busca de transportadoras que falhava
// deixava a tela vazia e so um toast. Estes testes fixam o estado de erro
// visivel na area do resultado e a acao de tentar de novo. O formulario de
// busca e trocado por um stub que chama `onSearch` direto — o Select do Radix
// nao abre no jsdom sem os shims de pointer event.

const searchRoutes = vi.fn();

// O Select do Radix nao abre no jsdom sem shims de pointer event. O repo ja usa
// este mock de `<select>` nativo (src/components/freight/QuotationForm.test.tsx).
vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: ReactNode;
  }) => (
    <select
      aria-label="select-nativo"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="">Selecione</option>
      {children}
    </select>
  ),
  SelectContent: ({ children }: { children?: ReactNode }) => <>{children}</>,
  SelectItem: ({ value, children }: { value?: string; children?: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isLoading: false, session: null }),
}));

vi.mock("@/hooks/logistics/useTransportadoraRotas", () => ({
  useTransportadoraRotas: () => ({
    rotas: [],
    cidades: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    searchRoutes,
    addRota: { mutate: vi.fn(), isPending: false },
    updateRota: { mutate: vi.fn(), isPending: false },
    deleteRota: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock("@/hooks/logistics/useCotacoesMulticanal", () => ({
  useCotacoesMulticanal: () => ({
    cotacoes: [],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    createCotacao: { mutateAsync: vi.fn(), isPending: false },
    updateCotacao: { mutateAsync: vi.fn(), isPending: false },
    selectCotacao: vi.fn(),
  }),
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({
    cotarOuRegistrar: vi.fn().mockResolvedValue(null),
    isLoading: false,
  }),
}));

vi.mock("@/hooks/logistics/useMelhorEnvio", () => ({
  useMelhorEnvio: () => ({
    calcularFrete: vi.fn().mockResolvedValue(null),
    isLoading: false,
  }),
}));

vi.mock("@/hooks/logistics/useLalamoveOrders", () => ({
  useLalamoveOrders: () => ({
    calcularEntrega: vi.fn().mockResolvedValue(null),
    isLoading: false,
  }),
}));

vi.mock("@/hooks/integrations/useEvolutionWhatsApp", () => ({
  useEvolutionWhatsApp: () => ({
    sendCotacao: vi.fn().mockResolvedValue(null),
    instancias: { data: [], isLoading: false, error: null },
  }),
}));

vi.mock("@/hooks/integrations/useCotacaoEmail", () => ({
  useCotacaoEmail: () => ({ sendCotacaoEmail: vi.fn().mockResolvedValue(null) }),
}));

vi.mock("@/hooks/integrations/useGeocoding", () => ({
  useGeocoding: () => ({ geocodeAddress: vi.fn().mockResolvedValue(null) }),
}));

vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false, error: null }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
  },
}));

function renderPage() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <ConfirmProvider>
          <CotacaoMultiCanal />
        </ConfirmProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("CotacaoMultiCanal — falha na busca (etapa 128)", () => {
  beforeEach(() => {
    searchRoutes.mockClear();
  });

  function preencherTrechoEBuscar() {
    // selects[0] e a estrategia Nexus; origem e destino vem depois dela.
    const selects = screen.getAllByLabelText("select-nativo");
    fireEvent.change(selects[1], { target: { value: "SP" } });
    fireEvent.change(selects[2], { target: { value: "RJ" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Buscar Transportadoras/i }),
    );
  }

  // A tela ja tem alertas proprios (flags desligadas); o da busca e o que
  // carrega o titulo do ErrorState.
  function acharAlertaDeErroDaBusca() {
    return waitFor(() => {
      const alerta = screen
        .getAllByRole("alert")
        .find((el) => el.textContent?.includes("Erro ao buscar transportadoras"));
      if (!alerta) throw new Error("area de erro da busca ainda nao apareceu");
      return alerta;
    });
  }

  it("mostra a area de erro, em vez de tela vazia, quando a busca rejeita", async () => {
    renderPage();
    searchRoutes.mockRejectedValueOnce(new Error("Failed to fetch"));

    preencherTrechoEBuscar();

    const alerta = await acharAlertaDeErroDaBusca();
    // `Failed to fetch` e classificado como falha de rede pelo ErrorState.
    expect(alerta.querySelector('[data-tipo-falha="rede"]')).not.toBeNull();
  });

  it("tentar de novo repete a busca e some com o erro quando ela volta", async () => {
    renderPage();
    searchRoutes.mockRejectedValueOnce(new Error("Failed to fetch"));
    preencherTrechoEBuscar();
    const alerta = await acharAlertaDeErroDaBusca();
    expect(searchRoutes).toHaveBeenCalledTimes(1);

    searchRoutes.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/i }));

    await waitFor(() => expect(searchRoutes).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(alerta.isConnected).toBe(false));
  });
});
