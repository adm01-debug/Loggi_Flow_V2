import { describe, it, expect } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { useDialogQueryParam } from "./useDialogQueryParam";

function Sonda({ param }: { param: string }) {
  const { isOpen, open, close } = useDialogQueryParam(param);
  const location = useLocation();
  const navegar = useNavigate();
  return (
    <div>
      <span data-testid="aberto">{isOpen ? "sim" : "nao"}</span>
      <span data-testid="url">{location.pathname + location.search}</span>
      <button onClick={() => open("novo")}>abrir</button>
      <button onClick={() => close()}>fechar</button>
      <button onClick={() => navegar(-1)}>voltar</button>
      <button onClick={() => navegar(1)}>avancar</button>
    </div>
  );
}

describe("useDialogQueryParam (etapas 064/065)", () => {
  it("abre gravando o par\u00e2metro e fecha removendo", () => {
    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <Sonda param="novo-cliente" />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("aberto").textContent).toBe("nao");
    act(() => screen.getByText("abrir").click());
    expect(screen.getByTestId("aberto").textContent).toBe("sim");
    expect(screen.getByTestId("url").textContent).toBe("/clientes?novo-cliente=novo");
    act(() => screen.getByText("fechar").click());
    expect(screen.getByTestId("aberto").textContent).toBe("nao");
    expect(screen.getByTestId("url").textContent).toBe("/clientes");
  });

  it("abre j\u00e1 aberto quando a URL chega com o par\u00e2metro (link colado)", () => {
    render(
      <MemoryRouter initialEntries={["/clientes?cliente=abc-123"]}>
        <Sonda param="cliente" />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("aberto").textContent).toBe("sim");
    expect(screen.getByTestId("url").textContent).toBe("/clientes?cliente=abc-123");
  });

  it("Voltar com o diálogo aberto fecha o diálogo e fica na tela (etapa 035)", () => {
    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <Sonda param="novo-cliente" />
      </MemoryRouter>,
    );
    act(() => screen.getByText("abrir").click());
    expect(screen.getByTestId("aberto").textContent).toBe("sim");

    act(() => screen.getByText("voltar").click());
    expect(screen.getByTestId("aberto").textContent).toBe("nao");
    expect(screen.getByTestId("url").textContent).toBe("/clientes");

    act(() => screen.getByText("avancar").click());
    expect(screen.getByTestId("aberto").textContent).toBe("sim");
  });

  it("fechar pelo X não deixa o diálogo no histórico", () => {
    render(
      <MemoryRouter initialEntries={["/clientes"]}>
        <Sonda param="novo-cliente" />
      </MemoryRouter>,
    );
    act(() => screen.getByText("abrir").click());
    act(() => screen.getByText("fechar").click());
    expect(screen.getByTestId("aberto").textContent).toBe("nao");

    act(() => screen.getByText("voltar").click());
    expect(screen.getByTestId("aberto").textContent).toBe("nao");
    expect(screen.getByTestId("url").textContent).toBe("/clientes");
  });
});
