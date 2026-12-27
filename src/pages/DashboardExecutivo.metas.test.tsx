import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { withQuery } from "@/test/renderWithQuery";
import DashboardExecutivo from "./DashboardExecutivo";

const banco = vi.hoisted(() => ({
  metas: { data: [] as unknown, error: null as unknown },
  admin: false,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const resposta =
        tabela === "metas_empresa" ? banco.metas : { data: [], error: null };
      const cadeia: object = new Proxy(
        {},
        {
          get: (_alvo, prop) =>
            prop === "then"
              ? (ok: (v: unknown) => unknown) =>
                  Promise.resolve(resposta).then(ok)
              : () => cadeia,
        },
      );
      return cadeia;
    },
  },
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isAdmin: banco.admin }),
}));
vi.mock("@/hooks/analytics/useExecutiveMetrics", () => ({
  useExecutiveMetrics: () => ({
    trends: { data: [] },
    carrierOtif: { data: [] },
    avgCollectionTime: { data: 30 },
  }),
}));
vi.mock("@/hooks/analytics/useAnalytics", () => ({
  useAnalytics: () => ({ monthlyData: [] }),
}));
vi.mock("@/hooks/analytics/useDashboardMetrics", () => ({
  useRecentAlerts: () => ({ data: [], isLoading: false }),
}));
vi.mock("@/components/ai/AIAssistant", () => ({ AIAssistant: () => null }));
vi.mock("@/components/common/PageHeader", () => ({
  PageHeader: ({ actions }: { actions: React.ReactNode }) => <>{actions}</>,
}));

function abrirPainel() {
  const Wrapper = withQuery();
  render(
    <Wrapper>
      <MemoryRouter>
        <ConfirmProvider>
          <DashboardExecutivo />
        </ConfirmProvider>
      </MemoryRouter>
    </Wrapper>,
  );
}

beforeEach(() => {
  banco.metas = { data: [], error: null };
  banco.admin = false;
});

describe("DashboardExecutivo: metas da empresa", () => {
  it("compara com as metas do banco, tambem para quem nao e admin", async () => {
    banco.metas.data = [
      { indicador: "otif", valor: 80 },
      { indicador: "tempo_coleta", valor: 24 },
    ];
    abrirPainel();

    expect(await screen.findByText("Meta: ≥80%")).toBeInTheDocument();
    expect(screen.getByText("Meta: ≤24h")).toBeInTheDocument();
    // 30 h de coleta contra a meta de 24 h.
    expect(screen.getByText("✗ Acima")).toBeInTheDocument();
    expect(screen.getByText("≥80%")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Metas da empresa" }),
    ).toBeNull();
  });

  it("sem a tabela no banco: avisa, usa o padrao e segue funcionando", async () => {
    banco.metas = {
      data: null,
      error: { code: "PGRST205", message: "sem tabela" },
    };
    banco.admin = true;
    abrirPainel();

    expect(
      await screen.findByText(/falta a atualização do banco de dados/),
    ).toBeInTheDocument();
    expect(screen.getByText("Meta: ≥95%")).toBeInTheDocument();
    // 30 h de coleta dentro do padrao de 48 h.
    expect(screen.queryByText("✗ Acima")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Metas da empresa" }),
    ).toBeDisabled();
  });
});
