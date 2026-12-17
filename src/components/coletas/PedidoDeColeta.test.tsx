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

  it("pedido de coleta vai pelo Zapp Web V2, com o numero da coleta", () => {
    render(
      <PedidoDeColeta
        coleta={{
          ...base,
          transportadora_id: "tr-1",
          transportadoras: {
            nome_fantasia: "Braspress",
            whatsapp_operacional: "(11) 98888-7777",
          },
        }}
      />,
    );
    const link = screen
      .getAllByRole("link")
      .find((a) => (a.getAttribute("href") ?? "").includes("view=inbox"));
    const href = link?.getAttribute("href") ?? "";
    expect(href).not.toContain("wa.me");
    expect(href).toContain("telefone=5511988887777");
    expect(href).toContain("ref=tr-1");
    expect(decodeURIComponent(href)).toContain("COL-2026-0100");
  });

  it("sem WhatsApp da transportadora, nao oferece o botao", () => {
    render(<PedidoDeColeta coleta={base} />);
    expect(screen.queryByText(/^WhatsApp$/i)).toBeNull();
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
