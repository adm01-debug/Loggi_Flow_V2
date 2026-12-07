import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useFocoPrimeiraFalha } from "./useFocoPrimeiraFalha";

function FormComFalha({ invalido }: { invalido: boolean }) {
  const focar = useFocoPrimeiraFalha();
  return (
    <div>
      <input aria-label="razao social" aria-invalid={invalido ? true : undefined} />
      <input aria-label="cep" />
      <button type="button" onClick={(e) => focar(e.currentTarget.parentElement)}>
        salvar
      </button>
    </div>
  );
}

describe("useFocoPrimeiraFalha", () => {
  it("leva o foco ao primeiro campo invalido", () => {
    render(<FormComFalha invalido />);
    screen.getByRole("button", { name: "salvar" }).click();
    expect(document.activeElement).toBe(screen.getByLabelText("razao social"));
  });

  it("nao mexe no foco quando nada esta invalido", () => {
    render(<FormComFalha invalido={false} />);
    const botao = screen.getByRole("button", { name: "salvar" });
    botao.focus();
    botao.click();
    expect(document.activeElement).toBe(botao);
  });
});
