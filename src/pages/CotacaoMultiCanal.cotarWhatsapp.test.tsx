import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import CotacaoMultiCanal from "./CotacaoMultiCanal";

/**
 * Ficha "WhatsApp fora do Zapp": o botao de cotacao por WhatsApp abria
 * `wa.me`, o WhatsApp pessoal de quem clicava. A conversa com a transportadora
 * passa a sair pelo numero da empresa (Zapp Web V2); telefone incompleto nao
 * abre nada nem registra a cotacao como enviada.
 */

const searchRoutes = vi.fn();
const createCotacao = { mutateAsync: vi.fn(), mutate: vi.fn() };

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
  SelectItem: ({
    value,
    children,
  }: {
    value?: string;
    children?: ReactNode;
  }) => <option value={value}>{children}</option>,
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
    createCotacao,
    updateCotacao: { mutateAsync: vi.fn(), isPending: false },
    selectCotacao: vi.fn(),
  }),
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({
    getQuotationAsync: vi.fn(),
    checkCoverageAsync: vi.fn(),
    isLoading: false,
  }),
}));
vi.mock("@/hooks/logistics/useMelhorEnvio", () => ({
  useMelhorEnvio: () => ({
    calcularFrete: { mutateAsync: vi.fn() },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/logistics/useLalamoveOrders", () => ({
  useLalamoveOrders: () => ({
    getQuotation: { mutateAsync: vi.fn() },
    isLoading: false,
  }),
}));
vi.mock("@/hooks/integrations/useEvolutionWhatsApp", () => ({
  useEvolutionWhatsApp: () => ({
    sendCotacao: vi.fn(),
    instancias: { data: [], isLoading: false, error: null },
  }),
}));
vi.mock("@/hooks/integrations/useCotacaoEmail", () => ({
  useCotacaoEmail: () => ({ sendCotacaoEmail: vi.fn() }),
}));
vi.mock("@/hooks/integrations/useGeocoding", () => ({
  useGeocoding: () => ({ geocodeAddress: vi.fn() }),
}));
vi.mock("@/hooks/security/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ flags: [], isLoading: false, error: null }),
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: toastError,
    info: vi.fn(),
    warning: vi.fn(),
  }),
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

const rota = (whatsapp: string | null) => ({
  id: "r-1",
  transportadora_id: "t-1",
  origem_estado: "SP",
  origem_cidade: null,
  origem_cep_inicio: null,
  origem_cep_fim: null,
  destino_estado: "RJ",
  destino_cidade: null,
  destino_cep_inicio: null,
  destino_cep_fim: null,
  prazo_dias: 5,
  preco_por_kg: 10,
  taxa_fixa: 50,
  ativo: true,
  observacoes: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  transportadora: {
    id: "t-1",
    nome_fantasia: "Transportes Teste",
    razao_social: "Transportes Teste",
    score_performance: 70,
    homologada: true,
    email_comercial: null,
    api_disponivel: false,
    whatsapp_operacional: whatsapp,
  },
});

const openSpy = vi.fn();

async function abrirCotacaoWhatsapp(whatsapp: string | null) {
  searchRoutes.mockResolvedValue([rota(whatsapp)]);
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter>
        <ConfirmProvider>
          <CotacaoMultiCanal />
        </ConfirmProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const selects = screen.getAllByLabelText("select-nativo");
  fireEvent.change(selects[1], { target: { value: "SP" } });
  fireEvent.change(selects[2], { target: { value: "RJ" } });
  fireEvent.change(screen.getByPlaceholderText("Ex: 15"), {
    target: { value: "10" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: /Buscar Transportadoras/i }),
  );
  fireEvent.click(await screen.findByRole("button", { name: /^WhatsApp$/i }));
}

describe("CotacaoMultiCanal - cotar por WhatsApp", () => {
  beforeEach(() => {
    searchRoutes.mockReset();
    createCotacao.mutate.mockReset();
    toastError.mockReset();
    openSpy.mockReset();
    vi.spyOn(window, "open").mockImplementation(openSpy);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("abre a conversa no Zapp Web V2, nao no WhatsApp pessoal", async () => {
    await abrirCotacaoWhatsapp("(11) 98888-7777");

    expect(openSpy).toHaveBeenCalledTimes(1);
    const url = String(openSpy.mock.calls[0][0]);
    expect(url).toContain("zapp-web-v2.vercel.app");
    expect(url).toContain("telefone=5511988887777");
    expect(url).toContain("origem=loggi");
    expect(url).toContain("ref=t-1");
    expect(url).not.toContain("wa.me");
    expect(createCotacao.mutate).toHaveBeenCalledTimes(1);
  });

  it("nao abre nada nem registra a cotacao quando o telefone esta incompleto", async () => {
    await abrirCotacaoWhatsapp("3333-4444");

    expect(openSpy).not.toHaveBeenCalled();
    expect(createCotacao.mutate).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });
});
