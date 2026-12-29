import { render, screen, fireEvent } from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { describe, it, expect, vi } from "vitest";
import { CotacaoSearchForm } from "./CotacaoSearchForm";

function montar(overrides: Partial<Parameters<typeof CotacaoSearchForm>[0]> = {}) {
  const props = {
    origemEstado: "",
    setOrigemEstado: vi.fn(),
    destinoEstado: "",
    setDestinoEstado: vi.fn(),
    origemCidade: "",
    setOrigemCidade: vi.fn(),
    destinoCidade: "",
    setDestinoCidade: vi.fn(),
    origemCep: "",
    setOrigemCep: vi.fn(),
    destinoCep: "",
    setDestinoCep: vi.fn(),
    pesoKg: "",
    setPesoKg: vi.fn(),
    volumes: "1",
    setVolumes: vi.fn(),
    valorMercadoria: "",
    setValorMercadoria: vi.fn(),
    destinatarioDoc: "",
    setDestinatarioDoc: vi.fn(),
    tipoFrete: "1",
    setTipoFrete: vi.fn(),
    modal: "R",
    setModal: vi.fn(),
    medidasCm: { comprimento: "", largura: "", altura: "" },
    setMedidaCm: vi.fn(),
    isSearching: false,
    onSearch: vi.fn(),
    ...overrides,
  };
  render(<CotacaoSearchForm {...props} />, { wrapper: withQuery() });
  return props;
}

describe("CotacaoSearchForm — etapa 088 (validacao por etapa)", () => {
  it("mostra o erro em cada campo e nao busca quando falta UF", () => {
    const props = montar();
    fireEvent.click(screen.getByRole("button", { name: /buscar transportadoras/i }));

    expect(screen.getByText("Escolha a UF de origem para cotar")).toBeInTheDocument();
    expect(screen.getByText("Escolha a UF de destino para cotar")).toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("mostra so o erro do destino quando a origem ja foi escolhida", () => {
    const props = montar({ origemEstado: "SP" });
    fireEvent.click(screen.getByRole("button", { name: /buscar transportadoras/i }));

    expect(
      screen.queryByText("Escolha a UF de origem para cotar"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Escolha a UF de destino para cotar")).toBeInTheDocument();
    expect(props.onSearch).not.toHaveBeenCalled();
  });

  it("busca quando o trecho esta completo", () => {
    const props = montar({ origemEstado: "SP", destinoEstado: "PE" });
    fireEvent.click(screen.getByRole("button", { name: /buscar transportadoras/i }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(props.onSearch).toHaveBeenCalledTimes(1);
  });

  it("marca o campo com aria-invalid e descreve o erro", () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: /buscar transportadoras/i }));

    const invalidos = screen
      .getAllByRole("combobox")
      .filter((el) => el.getAttribute("aria-invalid") === "true");
    expect(invalidos).toHaveLength(2);
    expect(invalidos[0].getAttribute("aria-describedby")).toBe("erro-origem-estado");
  });
});
