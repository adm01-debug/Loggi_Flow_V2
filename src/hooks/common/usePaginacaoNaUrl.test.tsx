import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { usePaginacaoNaUrl } from "./usePaginacaoNaUrl";

const linhas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i + 1) }));

function Sonda({ quantidade = 25 }: { quantidade?: number }) {
  const paginas = usePaginacaoNaUrl(linhas(quantidade), { initialPageSize: 10 });
  const local = useLocation();
  return (
    <div>
      <span data-testid="pagina">{paginas.currentPage}</span>
      <span data-testid="tamanho">{paginas.pageSize}</span>
      <span data-testid="total">{paginas.totalPages}</span>
      <span data-testid="primeiro">{paginas.paginatedData[0]?.id ?? "-"}</span>
      <span data-testid="url">{local.pathname + local.search}</span>
      <button onClick={() => paginas.nextPage()}>proxima</button>
      <button onClick={() => paginas.prevPage()}>anterior</button>
      <button onClick={() => paginas.setPageSize(20)}>tamanho 20</button>
    </div>
  );
}

describe("usePaginacaoNaUrl (etapa 174)", () => {
  it("sem parametro abre na primeira pagina com o endereco limpo", () => {
    render(
      <MemoryRouter initialEntries={["/envios"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pagina").textContent).toBe("1");
    expect(screen.getByTestId("tamanho").textContent).toBe("10");
    expect(screen.getByTestId("total").textContent).toBe("3");
    expect(screen.getByTestId("url").textContent).toBe("/envios");
  });

  it("link colado abre na pagina do endereco", () => {
    render(
      <MemoryRouter initialEntries={["/envios?pagina=2"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pagina").textContent).toBe("2");
    expect(screen.getByTestId("primeiro").textContent).toBe("11");
  });

  it("trocar de pagina grava na URL e voltar para a primeira limpa", () => {
    render(
      <MemoryRouter initialEntries={["/envios"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("proxima").click());
    expect(screen.getByTestId("url").textContent).toBe("/envios?pagina=2");
    act(() => screen.getByText("anterior").click());
    expect(screen.getByTestId("url").textContent).toBe("/envios");
  });

  it("trocar o tamanho grava tamanho e volta para a primeira pagina numa escrita", () => {
    render(
      <MemoryRouter initialEntries={["/envios?pagina=2"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("tamanho 20").click());
    expect(screen.getByTestId("tamanho").textContent).toBe("20");
    expect(screen.getByTestId("pagina").textContent).toBe("1");
    expect(screen.getByTestId("url").textContent).toBe("/envios?tamanho=20");
  });

  it("valor invalido cai no padrao em vez de esvaziar a lista", () => {
    render(
      <MemoryRouter initialEntries={["/envios?pagina=abc&tamanho=7"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("pagina").textContent).toBe("1");
    expect(screen.getByTestId("tamanho").textContent).toBe("10");
    expect(screen.getByTestId("primeiro").textContent).toBe("1");
  });
});
