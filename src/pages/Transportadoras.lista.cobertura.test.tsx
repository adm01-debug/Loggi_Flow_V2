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

describe("Transportadoras — estados e listagem", () => {
  it("enquanto carrega nao mostra totais nem cartoes", () => {
    h.lista = new Promise(() => undefined);
    montar();
    expect(screen.queryByText("Total Parceiros")).toBeNull();
    expect(screen.queryByText("Nenhuma transportadora")).toBeNull();
  });

  it("erro na consulta mostra o estado de erro com a mensagem", async () => {
    h.lista = { data: null, error: new Error("banco indisponivel") };
    montar();
    expect(
      await screen.findByText("Erro ao carregar transportadoras"),
    ).toBeInTheDocument();
    expect(screen.getByText("banco indisponivel")).toBeInTheDocument();
  });

  it("lista vazia oferece o caminho para as rotas por transportadora", async () => {
    h.lista = { data: [], error: null };
    montar();
    expect(
      await screen.findByText("Nenhuma transportadora"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Rotas por transportadora/ }),
    ).toHaveAttribute("href", "/rotas-transportadoras");
    expect(screen.queryByTestId("contagem")).toHaveTextContent("0/0");
  });

  it("consulta so registros nao excluidos, ordenados por nome, e as estatisticas por RPC", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    expect(chamou("is")[0].args).toEqual(["deleted_at", null]);
    expect(chamou("order")[0].args).toEqual(["nome_fantasia"]);
    expect(chamou("limit")[0].args).toEqual([500]);
    expect(chamou("rpc")[0].args).toEqual(["get_carrier_performance_stats"]);
  });

  it("totais: parceiros, ativas e movimentacao somada das entregas do RPC", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    const valor = (rotulo: string) =>
      screen.getByText(rotulo).previousElementSibling?.querySelector("p")
        ?.textContent;
    expect(valor("Total Parceiros")).toBe("3");
    expect(valor("Ativas_Grid")).toBe("2");
    expect(valor("Movimentação Total_Node")).toBe("15");
  });

  it("falha so no RPC de estatisticas nao derruba a lista", async () => {
    h.stats = { data: null, error: new Error("rpc fora") };
    montar();
    expect(await screen.findByText("Alfa Cargas")).toBeInTheDocument();
    expect(
      screen
        .getByText("Movimentação Total_Node")
        .previousElementSibling?.querySelector("p"),
    ).toHaveTextContent("0");
  });

  it("cartao mostra contato, email, homologacao, UFs e situacao", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    const alfa = within(cartao("Alfa Cargas"));
    expect(alfa.getByText("Alfa Transportes SA")).toBeInTheDocument();
    expect(alfa.getByText("Maria")).toBeInTheDocument();
    expect(alfa.getByText("MARIA@ALFA.COM")).toBeInTheDocument();
    expect(alfa.getByText(/Homologada desde 10\/02\/2026/)).toBeInTheDocument();
    expect(alfa.getByText("SP, RJ, MG +2")).toBeInTheDocument();
    expect(alfa.getByText("ACTIVE_NODE")).toBeInTheDocument();
    const beta = within(cartao("Beta Fretes"));
    expect(beta.getByText("OFFLINE")).toBeInTheDocument();
    expect(beta.getByText("RS")).toBeInTheDocument();
    expect(beta.queryByText(/Homologada desde/)).toBeNull();
  });

  it("estrelas seguem a nota: 80 enche 4 e 20 enche 1", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    const cheias = (nome: string) =>
      cartao(nome).querySelectorAll("svg.fill-yellow-400").length;
    expect(cheias("Alfa Cargas")).toBe(4);
    expect(cheias("Beta Fretes")).toBe(1);
    expect(cheias("Gama Log")).toBe(0);
  });
});

describe("Transportadoras — filtros, ordem, exportacao e paginacao", () => {
  it("filtra por estado atendido e por homologacao, e limpa tudo", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: "estado:SP" }));
    await waitFor(() => expect(nomes()).toEqual(["Alfa Cargas"]));
    fireEvent.click(screen.getByRole("button", { name: "limpar" }));
    await waitFor(() => expect(nomes()).toHaveLength(3));
    fireEvent.click(screen.getByRole("button", { name: "ativa:nao" }));
    await waitFor(() => expect(nomes()).toEqual(["Beta Fretes"]));
    fireEvent.click(screen.getByRole("button", { name: "ativa:sim" }));
    await waitFor(() => expect(nomes()).toEqual(["Alfa Cargas", "Gama Log"]));
    expect(screen.getByTestId("contagem")).toHaveTextContent("2/3");
  });

  it("busca por nome, razao social ou CNPJ", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    fireEvent.change(screen.getByLabelText("busca"), {
      target: { value: "beta ltda" },
    });
    await waitFor(() => expect(nomes()).toEqual(["Beta Fretes"]));
  });

  it("ordena por nome e por score, alternando a direcao", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: /Nome/ }));
    await waitFor(() =>
      expect(nomes()).toEqual(["Gama Log", "Beta Fretes", "Alfa Cargas"]),
    );
    fireEvent.click(screen.getByRole("button", { name: /Score/ }));
    // Ordem crescente por nota: a de 20 vem antes da de 80.
    await waitFor(() =>
      expect(nomes().indexOf("Beta Fretes")).toBeLessThan(
        nomes().indexOf("Alfa Cargas"),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: /Score/ }));
    await waitFor(() =>
      expect(nomes().indexOf("Alfa Cargas")).toBeLessThan(
        nomes().indexOf("Beta Fretes"),
      ),
    );
  });

  it("exporta a lista inteira em CSV e em JSON", async () => {
    montar();
    await screen.findByText("Alfa Cargas");
    fireEvent.click(screen.getByRole("button", { name: "CSV" }));
    fireEvent.click(screen.getByRole("button", { name: "JSON" }));
    expect(h.exportToCSV).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ id: "t1" })]),
      {
        filename: "transportadoras",
      },
    );
    expect(h.exportToJSON.mock.calls[0][0]).toHaveLength(3);
    expect(h.exportToJSON.mock.calls[0][1]).toEqual({
      filename: "transportadoras",
    });
  });

  it("pagina de 12 em 12", async () => {
    h.lista = {
      data: Array.from({ length: 13 }, (_, i) =>
        t({
          id: `p${i}`,
          nome_fantasia: `Carrier ${String(i).padStart(2, "0")}`,
        }),
      ),
      error: null,
    };
    montar();
    await screen.findByText("Carrier 00");
    expect(nomes()).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "Próxima página" }));
    await waitFor(() => expect(nomes()).toEqual(["Carrier 12"]));
  });
});
