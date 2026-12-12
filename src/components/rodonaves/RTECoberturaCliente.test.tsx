import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { RTECoberturaCliente } from "./RTECoberturaCliente";

const hook = vi.hoisted(() => ({
  checkCoverage: vi.fn(),
  resultado: undefined as
    | { covered: boolean | null; unitCode: string | null; unitName: string | null }
    | undefined,
  carregando: false,
}));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({
    checkCoverage: hook.checkCoverage,
    coverageResult: hook.resultado,
    isLoadingCoverage: hook.carregando,
  }),
}));

const props = {
  cep: "",
  cnpj: "12345678000199",
  atende: "" as const,
  unidade: "",
  consultadoEm: "",
  onResultado: vi.fn(),
};

describe("RTECoberturaCliente (etapa 092)", () => {
  beforeEach(() => {
    hook.checkCoverage.mockReset();
    hook.resultado = undefined;
    hook.carregando = false;
    props.onResultado = vi.fn();
  });

  it("mostra 'Nao conferido' e so libera a consulta com CEP de 8 digitos", () => {
    const { rerender } = render(<RTECoberturaCliente {...props} />);
    expect(screen.getByTestId("badge-cobertura-rte")).toHaveTextContent(
      "Nao conferido",
    );
    expect(screen.getByRole("button", { name: /conferir malha/i })).toBeDisabled();

    rerender(<RTECoberturaCliente {...props} cep="01310-100" />);
    expect(screen.getByRole("button", { name: /conferir malha/i })).toBeEnabled();
  });

  it("consulta a malha com o CEP apenas em digitos", () => {
    render(<RTECoberturaCliente {...props} cep="01310-100" />);
    fireEvent.click(screen.getByRole("button", { name: /conferir malha/i }));
    expect(hook.checkCoverage).toHaveBeenCalledWith({
      cep: "01310100",
      cnpj: "12345678000199",
    });
  });

  it("devolve o resultado da consulta para o cadastro", () => {
    hook.resultado = {
      covered: true,
      unitCode: "207",
      unitName: "Vila Guilherme",
    };
    render(<RTECoberturaCliente {...props} cep="01310100" />);
    expect(props.onResultado).toHaveBeenCalledWith({
      atende: true,
      unidade: "207 — Vila Guilherme",
      quando: expect.any(String),
    });
  });

  it("mostra a cobertura ja gravada no cliente", () => {
    render(
      <RTECoberturaCliente
        {...props}
        cep="01310100"
        atende="nao"
        unidade="207 — Vila Guilherme"
        consultadoEm="2026-12-13T10:00:00.000Z"
      />,
    );
    expect(screen.getByTestId("badge-cobertura-rte")).toHaveTextContent(
      "Fora da malha",
    );
    expect(screen.getByText("207 — Vila Guilherme")).toBeInTheDocument();
    expect(screen.getByText(/conferido em/)).toBeInTheDocument();
  });
});
