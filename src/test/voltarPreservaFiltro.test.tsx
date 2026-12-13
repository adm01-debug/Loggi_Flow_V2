import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { useFiltersNaUrl } from "@/hooks/common/useFiltersNaUrl";
import { usePaginacaoNaUrl } from "@/hooks/common/usePaginacaoNaUrl";
import { useOrdenacaoNaUrl } from "@/hooks/common/useOrdenacaoNaUrl";
import type { FilterConfig } from "@/hooks/common/useFilters";

// Etapa 033 do plano de UX: Voltar de uma listagem restaura filtro, pagina e
// ordenacao. A sonda usa os mesmos hooks das seis telas de listagem e navega de
// verdade para o detalhe e de volta, em vez de so conferir o endereco.

const LINHAS = [
  { nome: "Alfa Um", status: "ativo" },
  { nome: "Alfa Dois", status: "ativo" },
  { nome: "Alfa Tres", status: "ativo" },
  { nome: "Beta Um", status: "inativo" },
  { nome: "Gama Um", status: "inativo" },
];

const FILTROS: FilterConfig<(typeof LINHAS)[number]> = {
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

function Sonda() {
  const filtros = useFiltersNaUrl(LINHAS, FILTROS);
  const { sortedData, sortState } = useOrdenacaoNaUrl(filtros.filteredData, {
    defaultKey: "nome",
    defaultDirection: "asc",
  });
  const paginacao = usePaginacaoNaUrl(sortedData, { initialPageSize: 2 });
  const navegar = useNavigate();

  return (
    <div>
      <span data-testid="q">{filtros.filters.search ?? ""}</span>
      <span data-testid="status">{filtros.filters.status ?? "all"}</span>
      <span data-testid="pagina">{String(paginacao.currentPage)}</span>
      <span data-testid="ordem">{`${String(sortState.key ?? "")}:${sortState.direction ?? ""}`}</span>
      <span data-testid="linhas">
        {paginacao.paginatedData.map((linha) => linha.nome).join(",")}
      </span>
      <button type="button" onClick={() => navegar("/envios/ENV-1")}>
        abrir-detalhe
      </button>
      <button type="button" onClick={() => navegar(-1)}>
        voltar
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

describe("Voltar de uma listagem preserva o estado (etapa 033)", () => {
  it("volta do detalhe com filtro, pagina, ordenacao e a mesma linha", () => {
    render(rota("/envios?q=alfa&status=ativo&pagina=2&ordem=nome:desc"));
    expect(ler("q")).toBe("alfa");
    expect(ler("status")).toBe("ativo");
    expect(ler("pagina")).toBe("2");
    expect(ler("ordem")).toBe("nome:desc");
    // O criterio da etapa e voltar para a mesma linha que o usuario via, nao
    // prever o desempate da ordenacao: captura o que estava na tela.
    const antes = {
      q: ler("q"),
      status: ler("status"),
      pagina: ler("pagina"),
      ordem: ler("ordem"),
      linhas: ler("linhas"),
    };
    expect(antes.linhas).not.toBe("");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "abrir-detalhe" }));
    });
    // No detalhe o filtro nao existe; o que importa e o que volta. A sonda
    // fica montada (como na tela real, em que a listagem sai da rota), entao
    // so a busca limpa e o teste segue.
    expect(ler("q")).toBe("");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "voltar" }));
    });
    expect({
      q: ler("q"),
      status: ler("status"),
      pagina: ler("pagina"),
      ordem: ler("ordem"),
      linhas: ler("linhas"),
    }).toEqual(antes);
  });

  it("listagem sem filtro continua limpa depois de Voltar", () => {
    render(rota("/envios"));
    expect(ler("q")).toBe("");
    expect(ler("status")).toBe("all");
    expect(ler("pagina")).toBe("1");

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "abrir-detalhe" }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "voltar" }));
    });
    expect(ler("q")).toBe("");
    expect(ler("status")).toBe("all");
    expect(ler("pagina")).toBe("1");
  });

  it("as seis listagens leem filtro, pagina e ordenacao do endereco", () => {
    const telas = [
      "src/pages/Envios.tsx",
      "src/pages/Coletas.tsx",
      "src/pages/Clientes.tsx",
      "src/pages/Fornecedores.tsx",
      "src/pages/Transportadoras.tsx",
      "src/pages/Ocorrencias.tsx",
    ];
    for (const tela of telas) {
      const fonte = fs.readFileSync(path.join(process.cwd(), tela), "utf-8");
      expect(fonte, `${tela} filtra pela URL`).toContain("useFiltersNaUrl");
      expect(fonte, `${tela} pagina pela URL`).toContain("usePaginacaoNaUrl");
      expect(fonte, `${tela} ordena pela URL`).toContain("useOrdenacaoNaUrl");
    }
  });
});

