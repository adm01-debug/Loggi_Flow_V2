import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AcoesDeContato } from "./AcoesDeContato";

const ocorrencia = {
  tipo_ocorrencia: "ausente",
  descricao: "DESTINATARIO AUSENTE",
  created_at: "2026-12-13T12:00:00.000Z",
  entrega: {
    numero_entrega: "ENT-2026-0500",
    nf_remessa: "123456",
    codigo_rastreamento: "BRP-777888",
    endereco_entrega: "Rua das Flores, 100",
  },
};

function renderizar() {
  return render(<AcoesDeContato ocorrencia={ocorrencia} />);
}

describe("AcoesDeContato", () => {
  it("monta o e-mail do SAC com NF e CT-e no corpo", () => {
    renderizar();
    const link = screen.getByText(/E-mail ao SAC/i).closest("a");
    expect(link?.getAttribute("href")).toContain("mailto:");
    const href = decodeURIComponent(link?.getAttribute("href") ?? "");
    expect(href).toContain("NF: 123456");
    expect(href).toContain("CT-e/rastreio: BRP-777888");
    expect(href).toContain("Pedido/entrega: ENT-2026-0500");
  });

  it("pede comprovante em link proprio", () => {
    renderizar();
    const link = screen.getByText(/Pedir comprovante/i).closest("a");
    const href = decodeURIComponent(link?.getAttribute("href") ?? "");
    expect(href).toContain("comprovante");
    expect(href).toContain("canhoto assinado");
  });

  it("abre WhatsApp com a mensagem pronta", () => {
    renderizar();
    const link = screen.getAllByRole("link").find((a) =>
      (a.getAttribute("href") ?? "").startsWith("https://wa.me/"),
    );
    expect(link?.getAttribute("href")).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(link?.getAttribute("href") ?? "")).toContain(
      "Pedido: ENT-2026-0500",
    );
  });
});
