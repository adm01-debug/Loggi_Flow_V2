import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { useTabNaUrl } from "./useTabNaUrl";

const ABAS = ["ativas", "pendentes", "todas"] as const;

function Sonda() {
  const [aba, setAba] = useTabNaUrl(ABAS, "ativas");
  const local = useLocation();
  return (
    <div>
      <span data-testid="aba">{aba}</span>
      <span data-testid="url">{local.pathname + local.search}</span>
      <button onClick={() => setAba("pendentes")}>pendentes</button>
      <button onClick={() => setAba("ativas")}>ativas</button>
    </div>
  );
}

describe("useTabNaUrl (etapa 175)", () => {
  it("sem parametro abre na aba padrao com o endereco limpo", () => {
    render(
      <MemoryRouter initialEntries={["/cotacoes"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("aba").textContent).toBe("ativas");
    expect(screen.getByTestId("url").textContent).toBe("/cotacoes");
  });

  it("link colado abre direto na aba do endereco", () => {
    render(
      <MemoryRouter initialEntries={["/cotacoes?tab=todas"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("aba").textContent).toBe("todas");
  });

  it("trocar de aba grava na URL e voltar a padrao limpa", () => {
    render(
      <MemoryRouter initialEntries={["/cotacoes"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("pendentes").click());
    expect(screen.getByTestId("url").textContent).toBe("/cotacoes?tab=pendentes");
    act(() => screen.getByText("ativas").click());
    expect(screen.getByTestId("url").textContent).toBe("/cotacoes");
  });

  it("aba desconhecida cai na padrao", () => {
    render(
      <MemoryRouter initialEntries={["/cotacoes?tab=inexistente"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("aba").textContent).toBe("ativas");
  });

  it("preserva os outros parametros do endereco", () => {
    render(
      <MemoryRouter initialEntries={["/cotacoes?canal=email"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("pendentes").click());
    expect(screen.getByTestId("url").textContent).toBe(
      "/cotacoes?canal=email&tab=pendentes",
    );
  });
});
