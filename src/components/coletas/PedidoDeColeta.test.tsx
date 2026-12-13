import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PedidoDeColeta } from "./PedidoDeColeta";

const base = {
  numero_coleta: "COL-2026-0100",
  endereco_coleta: "Rua A, 10 - Sao Paulo/SP",
  contato_coleta: "(11) 99999-0000",
  qtd_volumes: 4,
  peso_estimado_kg: 32.5,
  nf_fornecedor: "123456",
  data_prevista_coleta: "2026-12-15T12:00:00.000Z",
  status: "solicitada",
  tipo_coleta: "transportadora" as const,
  transportadoras: { nome_fantasia: "Braspress" },
  fornecedores: { razao_social: "Promo Brindes Ltda", nome_fantasia: "Promo" },
};

describe("PedidoDeColeta", () => {
  it("monta o pedido com volumes, peso e NF", () => {
    render(<PedidoDeColeta coleta={base} />);
    expect(screen.getByText(/4 volumes/)).toBeTruthy();
    expect(screen.getByText(/NF 123456/)).toBeTruthy();
    expect(screen.getByText(/Braspress/)).toBeTruthy();
  });

  it("link de e-mail leva assunto e corpo", () => {
    render(<PedidoDeColeta coleta={base} />);
    const link = screen.getAllByRole("link").find((a) =>
      (a.getAttribute("href") ?? "").startsWith("mailto:"),
    );
    const href = decodeURIComponent(link?.getAttribute("href") ?? "");
    expect(href).toContain("Solicitação de coleta COL-2026-0100");
    expect(href).toContain("Endereço: Rua A, 10");
  });

  it("avisa coleta nao realizada no dia previsto", () => {
    render(
      <PedidoDeColeta
        coleta={{ ...base, data_prevista_coleta: "2020-01-02T12:00:00.000Z" }}
      />,
    );
    expect(screen.getByText(/Coleta não realizada/)).toBeTruthy();
  });

  it("nao avisa quando a coleta ja chegou", () => {
    render(
      <PedidoDeColeta
        coleta={{
          ...base,
          data_prevista_coleta: "2020-01-02T12:00:00.000Z",
          status: "chegou_expedicao",
        }}
      />,
    );
    expect(screen.queryByText(/Coleta não realizada/)).toBeNull();
  });
});
