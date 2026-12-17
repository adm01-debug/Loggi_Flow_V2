import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { MaskedInput } from "./MaskedInput";

/**
 * Etapa 154 do PLANO_UX_NAVEGACAO_200_ETAPAS: CNPJ, CEP e telefone abrem o
 * teclado certo no celular em vez do alfabetico.
 */
describe("MaskedInput (etapa 154)", () => {
  it("CNPJ e CEP abrem o teclado numerico", () => {
    const { container } = render(
      <>
        <MaskedInput maskType="cnpj" aria-label="CNPJ" />
        <MaskedInput maskType="cep" aria-label="CEP" />
        <MaskedInput maskType="cpf-cnpj" aria-label="CPF ou CNPJ" />
      </>,
    );

    container.querySelectorAll("input").forEach((campo) => {
      expect(campo.getAttribute("inputmode")).toBe("numeric");
    });
  });

  it("telefone abre o teclado de ligacao", () => {
    const { container } = render(<MaskedInput maskType="phone" aria-label="Telefone" />);

    expect(container.querySelector("input")?.getAttribute("inputmode")).toBe("tel");
  });

  it("quem usa o campo ainda pode trocar o teclado", () => {
    const { container } = render(
      <MaskedInput maskType="cep" inputMode="decimal" aria-label="CEP" />,
    );

    expect(container.querySelector("input")?.getAttribute("inputmode")).toBe("decimal");
  });
});
