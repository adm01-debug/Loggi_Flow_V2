import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { Toaster, toast } from "@/components/ui/sonner";

describe("Toaster", () => {
  it("tem botao de fechar e fica acima da barra inferior no celular", async () => {
    render(<Toaster />);
    act(() => {
      toast("aviso");
    });

    expect(
      await screen.findByRole("button", { name: "Fechar aviso" }),
    ).toBeInTheDocument();
    const lista = document.querySelector<HTMLElement>("[data-sonner-toaster]");
    expect(lista?.style.getPropertyValue("--mobile-offset-bottom")).toBe(
      "calc(4rem + env(safe-area-inset-bottom) + 8px)",
    );
  });
});
