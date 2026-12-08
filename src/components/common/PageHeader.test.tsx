import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Package } from "lucide-react";
import { PageHeader } from "./PageHeader";

describe("PageHeader", () => {
  it("Etapa 054: emite h1 por padrao, para o foco na troca de rota achar o titulo", () => {
    render(<PageHeader title="Coletas" showBack={false} />);
    expect(screen.getByRole("heading", { level: 1, name: "Coletas" })).toBeInTheDocument();
  });

  it("respeita as=\"h2\" quando o titulo e sub-secao", () => {
    render(<PageHeader title="Sub-secao" as="h2" showBack={false} />);
    expect(screen.getByRole("heading", { level: 2, name: "Sub-secao" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("mostra descricao, icone e acoes no mesmo cabecalho", () => {
    render(
      <PageHeader
        title="Expedicao"
        description="Saida de pedidos"
        icon={Package}
        actions={<button type="button">Novo</button>}
        showBack={false}
      />,
    );
    expect(screen.getByText("Saida de pedidos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novo" })).toBeInTheDocument();
  });
});
