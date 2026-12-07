import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import { useTabNaUrl } from "@/hooks/common/useTabNaUrl";
import { usePeriodoNaUrl } from "@/hooks/common/usePeriodoNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";

// Etapa 186 do plano de UX: dez telas que ja guardam o estado no endereco
// precisam provar tres coisas — link colado abre no mesmo estado, atualizar a
// pagina (remontar) mantem, e Voltar/Avancar andam pelo mesmo estado.
//
// A sonda usa exatamente os hooks que as telas usam; o caso diz quais valores
// conferir, para cada tela. Uma conferencia de fonte (no fim do arquivo) falha
// se a tela deixar de ler a URL.

const LINHAS = [
  { nome: "Alfa Um", status: "ativo", valor: 10 },
  { nome: "Alfa Dois", status: "ativo", valor: 20 },
  { nome: "Alfa Tres", status: "ativo", valor: 30 },
  { nome: "Alfa Quatro", status: "inativo", valor: 40 },
  { nome: "Gama Um", status: "inativo", valor: 50 },
  { nome: "Gama Dois", status: "ativo", valor: 60 },
  { nome: "Gama Tres", status: "inativo", valor: 70 },
  { nome: "Beta Um", status: "ativo", valor: 80 },
  { nome: "Beta Dois", status: "inativo", valor: 90 },
  { nome: "Delta Um", status: "ativo", valor: 100 },
];

const ABAS = ["visao", "lista"] as const;

type Linha = (typeof LINHAS)[number];

const FILTROS: FilterConfig<Linha> = {
  search: { fields: ["nome"] },
  status: {
    field: "status",
    options: [
      { value: "all", label: "Todos" },
      { value: "ativo", label: "Ativo" },
      { value: "inativo", label: "Inativo" },
    ],
  },
};

function dia(data?: Date): string {
  if (!data) return "";
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${String(data.getDate()).padStart(2, "0")}`;
}

function Sonda() {
  const filtros = useFiltersNaUrl(LINHAS, FILTROS);
  const { sortedData, sortState } = useOrdenacaoNaUrl(filtros.filteredData, {
    defaultKey: "nome",
    defaultDirection: "asc",
  });
  const paginacao = usePaginacaoNaUrl(sortedData, { initialPageSize: 2 });
  const [aba, definirAba] = useTabNaUrl(ABAS, "visao");
  const [periodo, definirPeriodo] = usePeriodoNaUrl({ from: undefined, to: undefined });
  const navegar = useNavigate();

  return (
    <div>
      <span data-testid="q">{filtros.filters.search ?? ""}</span>
      <span data-testid="status">{filtros.filters.status ?? "all"}</span>
      <span data-testid="pagina">{String(paginacao.currentPage)}</span>
      <span data-testid="ordem">{`${String(sortState.key ?? "")}:${sortState.direction ?? ""}`}</span>
      <span data-testid="aba">{aba}</span>
      <span data-testid="de">{dia(periodo.from)}</span>
      <span data-testid="ate">{dia(periodo.to)}</span>

      <button
        type="button"
        onClick={() =>
          filtros.setStatus(filtros.filters.status === "ativo" ? "inativo" : "ativo")
        }
      >
        mudar-status
      </button>
      <button
        type="button"
        onClick={() => paginacao.setPage(paginacao.currentPage === 1 ? 2 : 1)}
      >
        mudar-pagina
      </button>
      <button
        type="button"
        onClick={() => definirAba(aba === "visao" ? "lista" : "visao")}
      >
        mudar-aba
      </button>
      <button
        type="button"
        onClick={() =>
          definirPeriodo({ from: new Date(2026, 1, 1), to: new Date(2026, 1, 28) })
        }
      >
        mudar-periodo
      </button>
      <button type="button" onClick={() => navegar(-1)}>
        voltar
      </button>
      <button type="button" onClick={() => navegar(1)}>
        avancar
      </button>
    </div>
  );
}

const rota = (url: string) => (
  <MemoryRouter initialEntries={[url]}>
    <Sonda />
  </MemoryRouter>
);

const ler = (campo: string) => screen.getByTestId(campo).textContent;

interface Caso {
  tela: string;
  arquivo: string;
  url: string;
  valores: Record<string, string>;
  mudanca: "status" | "pagina" | "aba" | "periodo";
  hooks: string[];
}

const CASOS: Caso[] = [
  {
    tela: "Envios",
    arquivo: "src/pages/Envios.tsx",
    url: "/envios?q=alfa&status=ativo&pagina=2&ordem=nome:desc",
    valores: { q: "alfa", status: "ativo", pagina: "2", ordem: "nome:desc" },
    mudanca: "pagina",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Coletas",
    arquivo: "src/pages/Coletas.tsx",
    url: "/coletas?status=ativo&pagina=2&tamanho=5",
    valores: { status: "ativo", pagina: "2" },
    mudanca: "status",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Clientes",
    arquivo: "src/pages/Clientes.tsx",
    url: "/clientes?q=alfa&pagina=2&ordem=valor:asc",
    valores: { q: "alfa", pagina: "2", ordem: "valor:asc" },
    mudanca: "pagina",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Fornecedores",
    arquivo: "src/pages/Fornecedores.tsx",
    url: "/fornecedores?q=gama&status=inativo",
    valores: { q: "gama", status: "inativo" },
    mudanca: "status",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Transportadoras",
    arquivo: "src/pages/Transportadoras.tsx",
    url: "/transportadoras?q=gama&pagina=2",
    valores: { q: "gama", pagina: "2" },
    mudanca: "pagina",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Ocorrencias",
    arquivo: "src/pages/Ocorrencias.tsx",
    url: "/ocorrencias?q=beta&status=ativo",
    valores: { q: "beta", status: "ativo" },
    mudanca: "status",
    hooks: ["useFiltersNaUrl", "usePaginacaoNaUrl", "useOrdenacaoNaUrl"],
  },
  {
    tela: "Central de Rastreamento",
    arquivo: "src/pages/CentralRastreamento.tsx",
    url: "/central-rastreamento?q=alfa&status=ativo",
    valores: { q: "alfa", status: "ativo" },
    mudanca: "status",
    hooks: ["useUrlState", "usePaginacaoNaUrl"],
  },
  {
    tela: "Dashboard de Cotacoes",
    arquivo: "src/pages/DashboardCotacoes.tsx",
    url: "/dashboard-cotacoes?tab=lista",
    valores: { aba: "lista" },
    mudanca: "aba",
    hooks: ["useTabNaUrl"],
  },
  {
    tela: "Dashboard de Custos",
    arquivo: "src/pages/CustosDashboard.tsx",
    url: "/custos?de=2026-01-01&ate=2026-01-31",
    valores: { de: "2026-01-01", ate: "2026-01-31" },
    mudanca: "periodo",
    hooks: ["usePeriodoNaUrl"],
  },
  {
    tela: "Gestao Melhor Envio",
    arquivo: "src/pages/GestaoMelhorEnvio.tsx",
    url: "/gestao-melhor-envio?tab=lista",
    valores: { aba: "lista" },
    mudanca: "aba",
    hooks: ["useTabNaUrl"],
  },
];

describe("link direto nas dez telas (etapa 186)", () => {
  for (const caso of CASOS) {
    it(`${caso.tela}: abrir, atualizar, voltar e avancar mantem o estado`, () => {
      const conferir = () => {
        for (const [campo, esperado] of Object.entries(caso.valores)) {
          expect(ler(campo), `${caso.tela} · ${campo}`).toBe(esperado);
        }
      };

      // 1) link colado com os parametros
      const { unmount } = render(rota(caso.url));
      conferir();
      unmount();

      // 2) atualizar a pagina: remontar com o mesmo endereco
      render(rota(caso.url));
      conferir();

      // 3) mudar um valor que grava historico, voltar e avancar
      const conferirMudanca = () => {
        if (caso.mudanca === "periodo") {
          expect([ler("de"), ler("ate")], `${caso.tela} · periodo`).toEqual(antes);
          return;
        }
        expect(ler(caso.mudanca), `${caso.tela} · ${caso.mudanca}`).toBe(antes);
      };
      const antes =
        caso.mudanca === "periodo" ? [ler("de"), ler("ate")] : ler(caso.mudanca);
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: `mudar-${caso.mudanca}` }));
      });
      if (caso.mudanca === "periodo") {
        expect([ler("de"), ler("ate")], `${caso.tela} · periodo mudou`).toEqual([
          "2026-02-01",
          "2026-02-28",
        ]);
      } else {
        expect(ler(caso.mudanca), `${caso.tela} · ${caso.mudanca} mudou`).not.toBe(antes);
      }
      const depois =
        caso.mudanca === "periodo" ? [ler("de"), ler("ate")] : ler(caso.mudanca);

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "voltar" }));
      });
      conferirMudanca();

      act(() => {
        fireEvent.click(screen.getByRole("button", { name: "avancar" }));
      });
      if (caso.mudanca === "periodo") {
        expect([ler("de"), ler("ate")], `${caso.tela} · Avancar`).toEqual(depois);
      } else {
        expect(ler(caso.mudanca), `${caso.tela} · Avancar`).toBe(depois);
      }
    });

    it(`${caso.tela}: a tela continua lendo o endereco`, () => {
      const fonte = fs.readFileSync(path.join(process.cwd(), caso.arquivo), "utf-8");
      for (const hook of caso.hooks) {
        expect(fonte, `${caso.arquivo} usa ${hook}`).toContain(hook);
      }
    });
  }
});
