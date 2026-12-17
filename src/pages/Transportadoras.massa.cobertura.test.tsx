import * as React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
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

type Chamada = { metodo: string; args: unknown[] };
const h = vi.hoisted(() => ({
  lista: null as unknown,
  stats: null as unknown,
  escrita: { error: null, count: 1 } as unknown,
  chamadas: [] as Chamada[],
  toast: vi.fn(),
  exportToCSV: vi.fn(),
  exportToJSON: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = () => {
    let escrita = false;
    const b: Record<string, unknown> = {};
    for (const m of [
      "select",
      "is",
      "order",
      "limit",
      "eq",
      "in",
      "not",
      "insert",
      "update",
    ]) {
      b[m] = (...args: unknown[]) => {
        h.chamadas.push({ metodo: m, args });
        if (m === "insert" || m === "update") escrita = true;
        return b;
      };
    }
    b.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      Promise.resolve(escrita ? h.escrita : h.lista).then(ok, ko);
    return b;
  };
  return {
    supabase: {
      from: () => criar(),
      rpc: (nome: string) => {
        h.chamadas.push({ metodo: "rpc", args: [nome] });
        return Promise.resolve(h.stats);
      },
    },
  };
});
vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: h.toast }),
}));
vi.mock("@/hooks/common/useExport", () => ({
  useExport: () => ({
    exportToCSV: h.exportToCSV,
    exportToJSON: h.exportToJSON,
  }),
}));
vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/onboarding/OnboardingTooltip", () => ({
  OnboardingTooltip: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuTrigger: ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DropdownMenuItem: ({
    children,
    onClick,
  }: {
    children?: React.ReactNode;
    onClick?: () => void;
  }) => <button onClick={onClick}>{children}</button>,
}));
vi.mock("./TransportadorasForm", () => ({ FormFields: () => null }));
vi.mock("@/components/common/FilterBar", () => ({
  FilterBar: (p: {
    search: string;
    onSearchChange: (v: string) => void;
    extraFilters: Array<{
      key: string;
      onChange: (v: string) => void;
      options: Array<{ value: string }>;
    }>;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    totalFiltered: number;
    totalOriginal: number;
  }) => (
    <div>
      <input
        aria-label="busca"
        value={p.search}
        onChange={(e) => p.onSearchChange(e.target.value)}
      />
      {p.extraFilters.map((f) => (
        <React.Fragment key={f.key}>
          {["SP", "sim", "nao"]
            .filter((v) => f.options.some((o) => o.value === v))
            .map((v) => (
              <button
                key={v}
                onClick={() => f.onChange(v)}
              >{`${f.key}:${v}`}</button>
            ))}
        </React.Fragment>
      ))}
      <span data-testid="contagem">{`${p.totalFiltered}/${p.totalOriginal}`}</span>
      {p.hasActiveFilters && <button onClick={p.onClearFilters}>limpar</button>}
    </div>
  ),
}));

import Transportadoras from "./Transportadoras";

const t = (over: Record<string, unknown>) => ({
  id: "x",
  razao_social: "Razao",
  nome_fantasia: "Fantasia",
  cnpj: null,
  contato_comercial: null,
  email_comercial: null,
  whatsapp_operacional: null,
  url_rastreamento: null,
  regioes_atendidas: null,
  homologada: true,
  data_homologacao: null,
  observacoes: null,
  created_at: "2026-01-01T00:00:00Z",
  score_performance: null,
  coverage_details: null,
  ...over,
});

const LISTA = [
  t({
    id: "t1",
    nome_fantasia: "Alfa Cargas",
    razao_social: "Alfa Transportes SA",
    contato_comercial: "Maria",
    email_comercial: "MARIA@ALFA.COM",
    homologada: true,
    data_homologacao: "2026-02-10T12:00:00Z",
    score_performance: 80,
    regioes_atendidas: ["SP", "RJ", "MG", "BA", "PR"],
  }),
  t({
    id: "t2",
    nome_fantasia: "Beta Fretes",
    razao_social: "Beta Ltda",
    homologada: false,
    score_performance: 20,
    coverage_details: { states: ["RS"], cities: [] },
  }),
  t({
    id: "t3",
    nome_fantasia: "Gama Log",
    razao_social: "Gama ME",
    homologada: true,
  }),
];

function montar() {
  const client = makeQueryClient();
  const spy = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <ConfirmProvider>
        <MemoryRouter>
          <Transportadoras />
        </MemoryRouter>
      </ConfirmProvider>
    </QueryClientProvider>,
  );
  return { spy };
}

const nomes = () =>
  Array.from(document.querySelectorAll("p.italic.truncate")).map(
    (e) => e.textContent,
  );
const cartao = (nome: string) =>
  screen.getByText(nome).closest("div.cursor-pointer") as HTMLElement;
const chamou = (metodo: string) =>
  h.chamadas.filter((c) => c.metodo === metodo);

beforeEach(() => {
  vi.clearAllMocks();
  h.chamadas.length = 0;
  h.lista = { data: LISTA, error: null };
  h.stats = {
    data: [
      { transportadora_id: "t1", total_entregas: 10, entregas_no_prazo: 8 },
      { transportadora_id: "t2", total_entregas: "5", entregas_no_prazo: 1 },
    ],
    error: null,
  };
  h.escrita = { error: null, count: 1 };
});

describe("Transportadoras — selecao e acoes em massa", () => {
  const marcar = (nome: string) =>
    fireEvent.click(within(cartao(nome)).getByRole("checkbox"));

  it("Ativar grava homologada e a data apenas nas ainda nao homologadas", async () => {
    const { spy } = montar();
    await screen.findByText("Alfa Cargas");
    marcar("Beta Fretes");
    expect(
      await screen.findByText("1 de 3 selecionado(s)"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ativar" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "1 transportadora(s) ativada(s)!",
      }),
    );
    const upd = chamou("update").pop();
    expect(upd?.args[0]).toMatchObject({ homologada: true });
    expect(
      (upd?.args[0] as { data_homologacao: string }).data_homologacao,
    ).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(chamou("in").pop()?.args).toEqual(["id", ["t2"]]);
    expect(chamou("not").pop()?.args).toEqual(["homologada", "is", true]);
    expect(spy).toHaveBeenCalledWith({ queryKey: ["transportadoras-list"] });
    await waitFor(() =>
      expect(screen.queryByText(/selecionado\(s\)/)).toBeNull(),
    );
  });

  it("Desativar pede confirmacao e grava homologada=false nas selecionadas", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    marcar("Alfa Cargas");
    marcar("Gama Log");
    fireEvent.click(await screen.findByRole("button", { name: "Desativar" }));
    expect(h.chamadas.some((c) => c.metodo === "update")).toBe(false);
    const dialogo = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Desativar" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith({
        title: "Sucesso",
        description: "2 transportadora(s) desativada(s)!",
      }),
    );
    expect(chamou("update").pop()?.args[0]).toEqual({ homologada: false });
    expect(chamou("in").pop()?.args).toEqual(["id", ["t1", "t3"]]);
  });

  it("erro na acao em massa avisa e mantem a selecao", async () => {
    h.escrita = { error: new Error("rls negou"), count: null };
    montar();
    await screen.findByText("Alfa Cargas");
    marcar("Beta Fretes");
    fireEvent.click(await screen.findByRole("button", { name: "Ativar" }));
    await waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Não foi possível alterar a homologação das transportadoras",
          variant: "destructive",
        }),
      ),
    );
    expect(screen.getByText("1 de 3 selecionado(s)")).toBeInTheDocument();
  });

  it("Selecionar todos marca todos os cartoes da pagina", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    marcar("Alfa Cargas");
    fireEvent.click(
      await screen.findByRole("button", { name: "Selecionar todos" }),
    );
    expect(
      await screen.findByText("3 de 3 selecionado(s)"),
    ).toBeInTheDocument();
  });
});
