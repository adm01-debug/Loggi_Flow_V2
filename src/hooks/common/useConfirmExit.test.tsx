import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { ConfirmProvider } from "@/components/common/ConfirmProvider";
import { useConfirmExit } from "./useConfirmExit";

function Tela({ sujo }: { sujo: boolean }) {
  useConfirmExit(sujo);
  return <p>formulario</p>;
}

describe("useConfirmExit", () => {
  it("marca o beforeunload quando ha dados nao salvos", () => {
    const router = createMemoryRouter([{ path: "/", element: <Tela sujo /> }]);
    render(
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>,
    );
    const evento = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    expect(screen.getByText("formulario")).toBeTruthy();
  });

  it("nao bloqueia a saida quando o formulario esta limpo", () => {
    const router = createMemoryRouter([
      { path: "/", element: <Tela sujo={false} /> },
    ]);
    render(
      <ConfirmProvider>
        <RouterProvider router={router} />
      </ConfirmProvider>,
    );
    const evento = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(false);
  });

  it("nao quebra quando o roteador nao permite bloqueio", () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createMemoryRouter([{ path: "/", element: <Tela sujo /> }]);
    expect(() =>
      render(
        <ConfirmProvider>
          <RouterProvider router={router} />
        </ConfirmProvider>,
      ),
    ).not.toThrow();
    erro.mockRestore();
  });
});
