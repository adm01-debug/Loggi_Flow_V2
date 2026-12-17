import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { usePeriodoNaUrl } from "./usePeriodoNaUrl";

const PADRAO = {
  from: new Date(2026, 0, 10),
  to: new Date(2026, 0, 20),
};

function Sonda() {
  const [periodo, setPeriodo] = usePeriodoNaUrl(PADRAO);
  const local = useLocation();
  const texto = (data: Date | undefined) =>
    data ? data.toISOString().slice(0, 10) : "-";
  return (
    <div>
      <span data-testid="de">{texto(periodo.from)}</span>
      <span data-testid="ate">{texto(periodo.to)}</span>
      <span data-testid="url">{local.pathname + local.search}</span>
      <button
        onClick={() =>
          setPeriodo({ from: new Date(2026, 1, 1), to: new Date(2026, 1, 5) })
        }
      >
        fevereiro
      </button>
      <button onClick={() => setPeriodo(PADRAO)}>padrao</button>
    </div>
  );
}

describe("usePeriodoNaUrl (etapa 176)", () => {
  it("sem parametro usa o periodo padrao com o endereco limpo", () => {
    render(
      <MemoryRouter initialEntries={["/custos"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("de").textContent).toBe("2026-01-10");
    expect(screen.getByTestId("url").textContent).toBe("/custos");
  });

  it("link colado abre o painel com o periodo do endereco", () => {
    render(
      <MemoryRouter initialEntries={["/custos?de=2026-03-01&ate=2026-03-31"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("de").textContent).toBe("2026-03-01");
    expect(screen.getByTestId("ate").textContent).toBe("2026-03-31");
  });

  it("trocar o periodo grava as duas datas numa escrita e o padrao limpa", () => {
    render(
      <MemoryRouter initialEntries={["/custos"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("fevereiro").click());
    expect(screen.getByTestId("url").textContent).toBe(
      "/custos?de=2026-02-01&ate=2026-02-05",
    );
    act(() => screen.getByText("padrao").click());
    expect(screen.getByTestId("url").textContent).toBe("/custos");
  });

  it("`de` sozinho vale como um dia", () => {
    render(
      <MemoryRouter initialEntries={["/custos?de=2026-04-02"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("de").textContent).toBe("2026-04-02");
    expect(screen.getByTestId("ate").textContent).toBe("2026-04-02");
  });

  it("data invalida cai no padrao", () => {
    render(
      <MemoryRouter initialEntries={["/custos?de=2026-13-45&ate=ontem"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("de").textContent).toBe("2026-01-10");
    expect(screen.getByTestId("ate").textContent).toBe("2026-01-20");
  });
});
