import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import { FormFields } from "@/pages/ClientesForm";
import { emptyForm } from "@/pages/ClientesForm.schema";

vi.mock("@/components/rodonaves/RTECoberturaCliente", () => ({
  RTECoberturaCliente: () => null,
}));

function Formulario({ estado }: { estado: string }) {
  const [form, setForm] = useState({ ...emptyForm, estado });
  return <FormFields form={form} setForm={setForm} />;
}

describe("Clientes: campo UF do cadastro (E025)", () => {
  it.each([
    ["Novo Cliente, sem estado", "", "UF"],
    ["Editar Cliente, com estado", "SP", "SP"],
  ])("%s: mostra só o valor, sem código solto", (_caso, estado, visivel) => {
    const { container } = render(<Formulario estado={estado} />);

    const campo = screen.getByRole("combobox", { name: "UF" });
    expect(campo).toHaveAttribute("id", "cli-uf");
    expect(campo.textContent).toBe(visivel);
    expect(container.textContent).not.toContain("cli-uf");
  });

  it("clicar no rótulo UF leva o foco ao campo", () => {
    render(<Formulario estado="" />);
    const campo = screen.getByRole("combobox", { name: "UF" });
    const focar = vi.spyOn(campo, "focus");

    fireEvent.click(screen.getByText("UF", { selector: "label" }));

    expect(focar).toHaveBeenCalled();
  });
});
