import { describe, it, expect } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useFiltersNaUrl } from "./useFiltersNaUrl";

interface Linha {
  numero: string;
  status: string;
}

const dados: Linha[] = [
  { numero: "ENT-1", status: "entregue" },
  { numero: "ENT-2", status: "aberto" },
];

function Sonda() {
  const { filteredData, filters, setSearch, setStatus, clearFilters } =
    useFiltersNaUrl(dados, {
      search: { fields: ["numero"] },
      status: {
        field: "status",
        options: [{ value: "aberto", label: "Aberto" }],
      },
    });
  const location = useLocation();
  return (
    <div>
      <span data-testid="linhas">
        {filteredData.map((l) => l.numero).join(",")}
      </span>
      <span data-testid="busca">{filters.search}</span>
      <span data-testid="url">{location.pathname + location.search}</span>
      <button onClick={() => setStatus("aberto")}>status aberto</button>
      <button onClick={() => setSearch("ENT-2")}>buscar ENT-2</button>
      <button onClick={() => clearFilters()}>limpar</button>
    </div>
  );
}

describe("useFiltersNaUrl (etapa 171)", () => {
  it("grava status e busca no endereco", () => {
    render(
      <MemoryRouter initialEntries={["/entregas"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("linhas").textContent).toBe("ENT-1,ENT-2");
    act(() => screen.getByText("status aberto").click());
    expect(screen.getByTestId("url").textContent).toBe(
      "/entregas?status=aberto",
    );
    expect(screen.getByTestId("linhas").textContent).toBe("ENT-2");
    act(() => screen.getByText("buscar ENT-2").click());
    expect(screen.getByTestId("url").textContent).toBe(
      "/entregas?status=aberto&q=ENT-2",
    );
    expect(screen.getByTestId("busca").textContent).toBe("ENT-2");
  });

  it("link com filtro abre a lista ja filtrada", () => {
    render(
      <MemoryRouter initialEntries={["/entregas?status=aberto&q=ENT-2"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("linhas").textContent).toBe("ENT-2");
    expect(screen.getByTestId("busca").textContent).toBe("ENT-2");
  });

  it("limpar volta ao endereco sem filtro", () => {
    render(
      <MemoryRouter initialEntries={["/entregas?status=aberto&q=ENT-2"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("limpar").click());
    expect(screen.getByTestId("url").textContent).toBe("/entregas");
    expect(screen.getByTestId("linhas").textContent).toBe("ENT-1,ENT-2");
  });
});
