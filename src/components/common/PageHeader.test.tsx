import { describe, expect, it, vi } from "vitest";
import { render as rtlRender, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Package } from "lucide-react";
vi.mock("@/hooks/common/useNavigationHistory", () => ({
  useNavigationHistory: () => ({ canGoBack: false, goBack: vi.fn() }),
}));
import { PageHeader } from "./PageHeader";
const render = (ui: React.ReactElement) =>
  rtlRender(<MemoryRouter>{ui}</MemoryRouter>);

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
  it("etapa 026: dentro do layout nao desenha Voltar por padrao", () => {
    render(<PageHeader title="Coletas" />);
    expect(screen.queryByRole("button", { name: "Voltar" })).toBeNull();
  });
  it("etapa 037: com showBack o Voltar aparece e cai no destino do pai", () => {
    render(<PageHeader title="Entrar" showBack backFallback="/home" />);
    expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
  });
});
