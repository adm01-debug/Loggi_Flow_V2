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

  it("abre a conversa no Zapp Web V2, nao no WhatsApp pessoal", () => {
    render(
      <AcoesDeContato
        ocorrencia={ocorrencia}
        whatsappTransportadora="(11) 98888-7777"
        transportadoraId="tr-1"
      />,
    );
    const link = screen
      .getAllByRole("link")
      .find((a) => (a.getAttribute("href") ?? "").includes("view=inbox"));
    const href = link?.getAttribute("href") ?? "";
    expect(href).not.toContain("wa.me");
    expect(href).toContain("telefone=5511988887777");
    expect(href).toContain("origem=loggi");
    expect(href).toContain("ref=tr-1");
    const texto = new URL(href).searchParams.get("texto") ?? "";
    expect(texto).toContain("Pedido: ENT-2026-0500");
  });

  it("liga pela central do Hello V3, nao pelo celular de quem atende", () => {
    render(
      <AcoesDeContato
        ocorrencia={ocorrencia}
        whatsappTransportadora="(11) 98888-7777"
        transportadoraId="tr-1"
      />,
    );
    const link = screen
      .getAllByRole("link")
      .find((a) => (a.getAttribute("href") ?? "").includes("/calls?"));
    const href = link?.getAttribute("href") ?? "";
    expect(href).toContain("https://hello-v3.vercel.app/calls?");
    expect(href).toContain("tel=5511988887777");
    expect(href).toContain("origem=loggi");
    expect(href).toContain("ref=tr-1");
    expect(href).not.toContain("tel:");
  });

  it("sem WhatsApp da transportadora, nao oferece o botao", () => {
    renderizar();
    expect(screen.queryByText(/^WhatsApp$/i)).toBeNull();
    expect(screen.queryByText(/^Ligar$/i)).toBeNull();
  });
});
