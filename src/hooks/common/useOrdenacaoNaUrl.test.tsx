import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useOrdenacaoNaUrl } from "./useOrdenacaoNaUrl";

const linhas = [
  { nome: "Carlos", idade: 30 },
  { nome: "Ana", idade: 25 },
  { nome: "Bruno", idade: 40 },
];

function Sonda() {
  const ordenacao = useOrdenacaoNaUrl(linhas, {
    defaultKey: "nome",
    defaultDirection: "asc",
  });
  const local = useLocation();
  return (
    <div>
      <span data-testid="primeiro">{ordenacao.sortedData[0].nome}</span>
      <span data-testid="direcao">
        {ordenacao.getSortDirection("nome") ?? "-"}
      </span>
      <span data-testid="url">{local.pathname + local.search}</span>
      <button onClick={() => ordenacao.toggleSort("nome")}>ordenar nome</button>
    </div>
  );
}

describe("useOrdenacaoNaUrl (etapa 174)", () => {
  it("sem parametro usa a ordem padrao", () => {
    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("primeiro").textContent).toBe("Ana");
    expect(screen.getByTestId("url").textContent).toBe("/clientes");
  });

  it("link colado abre a lista na ordem do endereco", () => {
    render(
      <MemoryRouter initialEntries={["/clientes?ordem=nome:desc"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("primeiro").textContent).toBe("Carlos");
    expect(screen.getByTestId("direcao").textContent).toBe("desc");
  });

  it("clicar no cabecalho alterna a ordem e grava na URL", () => {
    render(
      <MemoryRouter initialEntries={["/clientes?ordem=nome:asc"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("ordenar nome").click());
    expect(screen.getByTestId("url").textContent).toBe(
      "/clientes?ordem=nome%3Adesc",
    );
    expect(screen.getByTestId("primeiro").textContent).toBe("Carlos");
  });

  it("voltar ao estado sem ordem limpa o endereco", () => {
    render(
      <MemoryRouter initialEntries={["/clientes?ordem=nome:desc"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("ordenar nome").click());
    expect(screen.getByTestId("url").textContent).toBe("/clientes");
  });

  it("ordem invalida e ignorada", () => {
    render(
      <MemoryRouter initialEntries={["/clientes?ordem=inexistente:desc"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("primeiro").textContent).toBe("Ana");
    expect(screen.getByTestId("direcao").textContent).toBe("asc");
  });
});
