import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FormErrorAlert } from "./FormErrorAlert";

describe("FormErrorAlert (etapa 083)", () => {
  it("fica invisivel sem erro", () => {
    const { container } = render(<FormErrorAlert error={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("mostra a mensagem do servidor dentro do formulario", () => {
    render(<FormErrorAlert error={{ message: "CNPJ duplicado" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("CNPJ duplicado");
  });

  it("repete o envio pelo botao de tentar de novo", () => {
    const onRetry = vi.fn();
    render(
      <FormErrorAlert error={{ message: "Sem rede" }} onRetry={onRetry} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /tentar de novo/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("desabilita o botao enquanto tenta de novo", () => {
    render(
      <FormErrorAlert error={{ message: "Sem rede" }} onRetry={() => {}} retrying />,
    );
    expect(screen.getByRole("button", { name: /tentar de novo/i })).toBeDisabled();
  });
});
