import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useDialogQueryParam } from "./useDialogQueryParam";

function montar(rota: string) {
  return renderHook(
    () => ({
      dialogo: useDialogQueryParam("coleta"),
      rota: useLocation(),
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[rota]}>{children}</MemoryRouter>
      ),
    },
  );
}

describe("useDialogQueryParam", () => {
  it("abre e fecha refletindo o dialogo na URL", () => {
    const { result } = montar("/coletas");
    expect(result.current.dialogo.isOpen).toBe(false);
    act(() => result.current.dialogo.open("nova"));
    expect(result.current.rota.search).toBe("?coleta=nova");
    act(() => result.current.dialogo.close());
    expect(result.current.rota.search).toBe("");
  });

  it("preserva os outros parametros da tela", () => {
    const { result } = montar("/coletas?page=2");
    act(() => result.current.dialogo.open());
    expect(result.current.rota.search).toContain("page=2");
    expect(result.current.rota.search).toContain("coleta=1");
  });

  it("abre pelo link direto (?coleta=nova)", () => {
    const { result } = montar("/coletas?coleta=nova");
    expect(result.current.dialogo.isOpen).toBe(true);
    expect(result.current.dialogo.value).toBe("nova");
  });
});
