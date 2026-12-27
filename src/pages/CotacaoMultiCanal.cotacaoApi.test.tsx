import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { makeQueryClient } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import CotacaoMultiCanal from "./CotacaoMultiCanal";

/**
 * Ficha UI-CotacaoMultiCanal-01: o botão "Cotar API" não podia gravar
 * `taxa_fixa + preco_por_kg*peso` como resposta da transportadora. Quem tem
 * integração cota de verdade; quem não tem fica pendente, sem valor inventado.
 */

const searchRoutes = vi.fn();
const createCotacao = { mutateAsync: vi.fn(), mutate: vi.fn() };
const getQuotationAsync = vi.fn();
const checkCoverageAsync = vi.fn();
const invokeEdge = vi.hoisted(() => vi.fn());

vi.mock("@/lib/edgeClient", () => ({ invokeEdge }));
vi.mock("@/lib/webhooksFrete", () => ({
  dispararWebhooksFrete: vi.fn(),
  EVENTO_COTACAO_SOLICITADA: "cotacao.solicitada",
}));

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
    getQuotationAsync,
    checkCoverageAsync,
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
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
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

const rota = (nomeFantasia: string) => ({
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
    nome_fantasia: nomeFantasia,
    razao_social: nomeFantasia,
    score_performance: 70,
    homologada: true,
    email_comercial: null,
    api_disponivel: true,
    whatsapp_operacional: null,
  },
});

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

async function buscarCom(nomeFantasia: string) {
  searchRoutes.mockResolvedValue([rota(nomeFantasia)]);
  renderPage();
  const selects = screen.getAllByLabelText("select-nativo");
  fireEvent.change(selects[1], { target: { value: "SP" } });
  fireEvent.change(selects[2], { target: { value: "RJ" } });
  fireEvent.change(screen.getByPlaceholderText("Ex: 15"), {
    target: { value: "10" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: /Buscar Transportadoras/i }),
  );
  await screen.findByRole("button", { name: /Cotar API/i });
}

describe("CotacaoMultiCanal - cotar via API da transportadora", () => {
  beforeEach(() => {
    searchRoutes.mockReset();
    createCotacao.mutateAsync.mockReset();
    createCotacao.mutateAsync.mockResolvedValue({ id: "c-1" });
    getQuotationAsync.mockReset();
    checkCoverageAsync.mockReset();
    checkCoverageAsync.mockResolvedValue(null);
  });

  it("sem integração, registra cotação pendente sem valor de tabela", async () => {
    await buscarCom("Transportes Regional Ltda");
    fireEvent.click(screen.getByRole("button", { name: /Cotar API/i }));

    await waitFor(() => expect(createCotacao.mutateAsync).toHaveBeenCalled());
    const enviado = createCotacao.mutateAsync.mock.calls[0][0];
    expect(enviado.canal).toBe("api");
    expect(enviado.valor_cotado).toBeUndefined();
    expect(enviado.observacoes).toMatch(/não tem integração automática/i);
    expect(getQuotationAsync).not.toHaveBeenCalled();
  });

  it("com Rodonaves cadastrada, grava o preço que a API devolveu", async () => {
    getQuotationAsync.mockResolvedValue({
      data: { Valor: 321.5, PrazoEntrega: 4 },
    });
    await buscarCom("Rodonaves Transportes");
    fireEvent.click(screen.getByRole("button", { name: /Cotar API/i }));

    await waitFor(() => expect(getQuotationAsync).toHaveBeenCalled());
    await waitFor(() => expect(createCotacao.mutateAsync).toHaveBeenCalled());
    const enviado = createCotacao.mutateAsync.mock.calls[0][0];
    expect(enviado.canal).toBe("api");
    expect(enviado.valor_cotado).toBe(321.5);
    expect(enviado.status).toBe("respondido");
  });
});

describe("CotacaoMultiCanal - validade da cotação Braspress", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      "loggi:rodonaves:origens",
      JSON.stringify({ "207": { cep: "01001000", cnpj: "11222333000181" } }),
    );
    searchRoutes.mockReset();
    searchRoutes.mockResolvedValue([rota("Braspress Transportes")]);
    createCotacao.mutateAsync.mockReset();
    createCotacao.mutateAsync.mockResolvedValue({ id: "c-1" });
    checkCoverageAsync.mockResolvedValue(null);
    invokeEdge.mockReset();
  });

  async function cotarBraspress(resposta: Record<string, unknown>) {
    invokeEdge.mockResolvedValue({ ok: true, data: resposta });
    renderPage();
    const selects = screen.getAllByLabelText("select-nativo");
    fireEvent.change(selects[1], { target: { value: "SP" } });
    fireEvent.change(selects[2], { target: { value: "RJ" } });
    const preencher = (placeholder: string, value: string, indice = 0) =>
      fireEvent.change(screen.getAllByPlaceholderText(placeholder)[indice], {
        target: { value },
      });
    preencher("00000-000", "01001000", 0);
    preencher("00000-000", "20040002", 1);
    preencher("Ex: 15", "10");
    preencher("1000", "500");
    preencher("000.000.000-00 ou 00.000.000/0000-00", "52998224725");
    preencher("40", "40");
    preencher("30", "30");
    preencher("20", "20");
    fireEvent.click(
      screen.getByRole("button", { name: /Buscar Transportadoras/i }),
    );
    await waitFor(() => expect(createCotacao.mutateAsync).toHaveBeenCalled());
    return createCotacao.mutateAsync.mock.calls[0][0];
  }

  it("grava a validade informada pela Braspress em expires_at", async () => {
    const enviado = await cotarBraspress({
      totalFrete: 80,
      prazo: 3,
      validade: "13/12/2026",
    });
    expect(enviado.expires_at).toBe("2026-12-14T02:59:59.000Z");
    expect(enviado).not.toHaveProperty("normalization_data");
  });

  it("sem validade, não inventa prazo e marca o registro", async () => {
    const enviado = await cotarBraspress({ totalFrete: 80, prazo: 3 });
    expect(enviado).not.toHaveProperty("expires_at");
    expect(enviado.normalization_data).toEqual({ validade_informada: false });
  });
});
