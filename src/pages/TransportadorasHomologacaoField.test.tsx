import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { HomologacaoField } from "./TransportadorasHomologacaoField";
import { emptyForm } from "./TransportadorasForm.schema";

// RB-092: transportadora nova nasce "a validar"; a homologacao vem do Singu e a
// tela so consegue suspender.

describe("HomologacaoField", () => {
  it("formulario novo nasce a validar, com a chave travada", () => {
    expect(emptyForm.homologada).toBe(false);
    const setForm = vi.fn();
    render(<HomologacaoField form={emptyForm} setForm={setForm} />);
    expect(screen.getByText("A validar")).toBeInTheDocument();
    const chave = screen.getByRole("switch");
    expect(chave).toBeDisabled();
    fireEvent.click(chave);
    expect(setForm).not.toHaveBeenCalled();
  });

  it("homologada pode ser suspensa", () => {
    const setForm = vi.fn();
    render(
      <HomologacaoField
        form={{ ...emptyForm, homologada: true }}
        setForm={setForm}
      />,
    );
    expect(screen.getByText("Homologada")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch"));
    expect(setForm).toHaveBeenCalledWith(
      expect.objectContaining({ homologada: false }),
    );
  });
});
