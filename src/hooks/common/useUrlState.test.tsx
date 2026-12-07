import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router-dom";
import { useUrlState } from "./useUrlState";

function Sonda({ modo }: { modo?: "push" | "replace" }) {
  const [status, setStatus] = useUrlState("status", "todos", { modo });
  const location = useLocation();
  const tipo = useNavigationType();
  return (
    <div>
      <span data-testid="valor">{status}</span>
      <span data-testid="url">{location.pathname + location.search}</span>
      <span data-testid="tipo">{tipo}</span>
      <button onClick={() => setStatus("aberto")}>abrir</button>
      <button onClick={() => setStatus("todos")}>limpar</button>
    </div>
  );
}

describe("useUrlState (etapa 170)", () => {
  it("sem parametro devolve o padrao e mantem o endereco limpo", () => {
    render(
      <MemoryRouter initialEntries={["/coletas"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("valor").textContent).toBe("todos");
    expect(screen.getByTestId("url").textContent).toBe("/coletas");
  });

  it("grava o valor sem derrubar os outros parametros", () => {
    render(
      <MemoryRouter initialEntries={["/coletas?tab=atrasadas"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("abrir").click());
    expect(screen.getByTestId("valor").textContent).toBe("aberto");
    expect(screen.getByTestId("url").textContent).toBe(
      "/coletas?tab=atrasadas&status=aberto",
    );
  });

  it("valor igual ao padrao sai da URL", () => {
    render(
      <MemoryRouter initialEntries={["/coletas?status=aberto"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("limpar").click());
    expect(screen.getByTestId("valor").textContent).toBe("todos");
    expect(screen.getByTestId("url").textContent).toBe("/coletas");
  });

  it("link colado abre com o valor da URL", () => {
    render(
      <MemoryRouter initialEntries={["/coletas?status=aberto"]}>
        <Sonda />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("valor").textContent).toBe("aberto");
  });

  it("push cria registro no historico e replace troca o atual", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/coletas"]}>
        <Sonda />
      </MemoryRouter>,
    );
    act(() => screen.getByText("abrir").click());
    expect(screen.getByTestId("tipo").textContent).toBe("PUSH");
    unmount();

    render(
      <MemoryRouter initialEntries={["/coletas"]}>
        <Sonda modo="replace" />
      </MemoryRouter>,
    );
    act(() => screen.getByText("abrir").click());
    expect(screen.getByTestId("tipo").textContent).toBe("REPLACE");
  });
});
