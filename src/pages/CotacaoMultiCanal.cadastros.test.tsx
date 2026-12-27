import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { withQuery } from "@/test/renderWithQuery";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import CotacaoMultiCanal from "./CotacaoMultiCanal";

/** E137/E138: escolher origem e caixa preenche o formulário da multicanal. */

const { estado } = vi.hoisted(() => ({
  estado: {
    linhas: {
      origens_despacho: [
        {
          id: "o-1",
          nome: "Galpão SP",
          uf: "SP",
          cep: "01310100",
          cnpj: "11222333000181",
        },
      ],
      caixas_padrao: [
        {
          id: "c-1",
          nome: "Caixa P",
          comprimento_cm: 30,
          largura_cm: 22,
          altura_cm: 11,
          peso_kg: 2.5,
          itens_por_caixa: 10,
        },
      ],
    },
    erroLeitura: null,
    escrita: { error: null, count: 1 },
    chamadas: [],
  } as import("@/test/supabaseCadastros").EstadoCadastros,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { criarSupabaseCadastros } = await import("@/test/supabaseCadastros");
  return { supabase: criarSupabaseCadastros(estado) };
});
vi.mock("@/components/ui/select", () => import("@/test/selectNativo"));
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
    searchRoutes: vi.fn(),
    refetch: vi.fn(),
  }),
}));
vi.mock("@/hooks/logistics/useCotacoesMulticanal", () => ({
  useCotacoesMulticanal: () => ({
    cotacoes: [],
    isLoading: false,
    refetch: vi.fn(),
    createCotacao: { mutateAsync: vi.fn() },
    updateCotacao: { mutateAsync: vi.fn(), isPending: false },
    selectCotacao: vi.fn(),
  }),
}));
vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({ isLoading: false }),
}));
vi.mock("@/hooks/logistics/useMelhorEnvio", () => ({
  useMelhorEnvio: () => ({ calcularFrete: { mutateAsync: vi.fn() } }),
}));
vi.mock("@/hooks/logistics/useLalamoveOrders", () => ({
  useLalamoveOrders: () => ({ getQuotation: { mutateAsync: vi.fn() } }),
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

const escolher = async (opcao: RegExp) => {
  const item = await screen.findByRole("option", { name: opcao });
  fireEvent.change(item.closest("select") as HTMLSelectElement, {
    target: { value: item.getAttribute("value") },
  });
};

describe("CotacaoMultiCanal - cadastros da cotação", () => {
  it("a origem preenche CEP e UF; a caixa, as três medidas e o peso", async () => {
    localStorage.clear();
    render(
      <MemoryRouter>
        <ConfirmProvider>
          <CotacaoMultiCanal />
        </ConfirmProvider>
      </MemoryRouter>,
      { wrapper: withQuery() },
    );

    await escolher(/Galpão SP/);
    expect(document.getElementById("cotacao-search-form-cep")).toHaveValue(
      "01310100",
    );

    await escolher(/Caixa P/);
    for (const [rotulo, valor] of [
      [/Comprimento/, 30],
      [/Largura/, 22],
      [/Altura/, 11],
      [/^Peso \(kg\)/, 2.5],
    ] as const) {
      expect(screen.getByLabelText(rotulo)).toHaveValue(valor);
    }
  });
});
