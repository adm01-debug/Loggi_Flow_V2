import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { GeoBlockingRulesList } from "./GeoBlockingRulesList";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";

const envolver = (ui: React.ReactElement) => <ConfirmProvider>{ui}</ConfirmProvider>;

const h = vi.hoisted(() => ({
  query: { data: [] as unknown[], isLoading: false, error: null as Error | null },
  criar: vi.fn(),
  editar: vi.fn(),
  alternar: vi.fn(),
  excluir: vi.fn(),
}));

vi.mock("@/hooks/security/useGeoBlockingRules", async (orig) => {
  const real = await orig<typeof import("@/hooks/security/useGeoBlockingRules")>();
  return {
    ...real,
    useGeoBlockingRules: () => h.query as unknown as UseQueryResult,
    useGeoBlockingRuleMutations: () => ({
      criar: { mutate: h.criar, isPending: false },
      editar: { mutate: h.editar, isPending: false },
      alternar: { mutate: h.alternar, isPending: false },
      excluir: { mutate: h.excluir, isPending: false },
    }),
  };
});

const regra = {
  id: "r1",
  country_code: "BR",
  country_name: "Brasil",
  rule_type: "block",
  description: "Teste",
  is_active: true,
  created_by: null,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

beforeEach(() => {
  h.query = { data: [], isLoading: false, error: null };
  vi.clearAllMocks();
});

describe("GeoBlockingRulesList", () => {
  it("mostra carregando, erro e vazio", () => {
    h.query = { data: [], isLoading: true, error: null };
    const { rerender } = render(envolver(<GeoBlockingRulesList />));
    expect(screen.getByText("Carregando...")).toBeTruthy();
    h.query = { data: [], isLoading: false, error: new Error("boom") };
    rerender(envolver(<GeoBlockingRulesList />));
    // Etapa 128: a falha aparece em portugues (com o que fazer), nao o texto cru do banco.
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível carregar as regras avançadas");
    h.query = { data: [], isLoading: false, error: null };
    rerender(envolver(<GeoBlockingRulesList />));
    expect(screen.getByText("Nenhuma regra avançada cadastrada")).toBeTruthy();
  });

  it("lista a regra e alterna o status", () => {
    h.query = { data: [regra], isLoading: false, error: null };
    render(envolver(<GeoBlockingRulesList />));
    expect(screen.getByText("Brasil")).toBeTruthy();
    expect(screen.getByText("Bloquear")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Ativar regra BR"));
    expect(h.alternar).toHaveBeenCalledWith({ id: "r1", isActive: false });
  });

  it("cria nova regra pelo formulário e valida o código", () => {
    render(envolver(<GeoBlockingRulesList />));
    fireEvent.click(screen.getByText("Nova Regra"));
    fireEvent.click(screen.getByText("Salvar"));
    expect(screen.getByRole("alert").textContent).toMatch(/2 letras/);
    expect(h.criar).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Código ISO"), { target: { value: "ar" } });
    fireEvent.change(screen.getByLabelText("Nome do país"), { target: { value: "Argentina" } });
    fireEvent.click(screen.getByText("Salvar"));
    expect(h.criar).toHaveBeenCalledTimes(1);
    expect(h.criar.mock.calls[0][0]).toMatchObject({ country_code: "AR", country_name: "Argentina", rule_type: "block" });
  });

  it("edita a regra existente", () => {
    h.query = { data: [regra], isLoading: false, error: null };
    render(envolver(<GeoBlockingRulesList />));
    fireEvent.click(screen.getByLabelText("Editar regra BR"));
    fireEvent.change(screen.getByLabelText("Nome do país"), { target: { value: "Brasil X" } });
    fireEvent.click(screen.getByText("Salvar"));
    expect(h.editar.mock.calls[0][0]).toMatchObject({ id: "r1", input: { country_name: "Brasil X" } });
  });

  it("exclui só depois de confirmar", () => {
    h.query = { data: [regra], isLoading: false, error: null };
    render(envolver(<GeoBlockingRulesList />));
    fireEvent.click(screen.getByLabelText("Excluir regra BR"));
    expect(h.excluir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Excluir regra"));
    expect(h.excluir.mock.calls[0][0]).toBe("r1");
  });
});

describe("descartar o que foi digitado", () => {
  it("Esc com o formulario alterado pede confirmacao e so fecha ao descartar", async () => {
    render(envolver(<GeoBlockingRulesList />));
    fireEvent.click(screen.getByText("Nova Regra"));
    fireEvent.change(screen.getByLabelText(/Nome do pa.s/), { target: { value: "Argentina" } });
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(
      await screen.findByText("Descartar o que foi digitado?"),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(screen.queryByLabelText("Nome do país")).toBeNull(),
    );
    expect(h.criar).not.toHaveBeenCalled();
  });
});
