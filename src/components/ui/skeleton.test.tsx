import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  Skeleton,
  SkeletonCard,
  SkeletonChart,
  SkeletonDashboard,
  SkeletonKPICard,
  SkeletonList,
  SkeletonProfile,
  SkeletonTable,
} from "./skeleton";

// Os skeletons sao as telas de espera: se um deles quebrar o usuario ve tela
// em branco em vez de carregamento. Cada composicao e montada uma vez.

describe("Skeleton", () => {
  it("converte width e height numericos em px e preserva os demais estilos", () => {
    const { container } = render(
      <Skeleton width={120} height={48} style={{ marginTop: 4 }} />,
    );

    const el = container.firstElementChild as HTMLElement;
    expect(el.style.width).toBe("120px");
    expect(el.style.height).toBe("48px");
    expect(el.style.marginTop).toBe("4px");
  });

  it("mantem width e height textuais como vieram", () => {
    const { container } = render(<Skeleton width="50%" height="2rem" />);

    const el = container.firstElementChild as HTMLElement;
    expect(el.style.width).toBe("50%");
    expect(el.style.height).toBe("2rem");
  });

  it("aplica a classe da variante e da animacao escolhidas", () => {
    const { container } = render(
      <Skeleton variant="circular" animation="pulse" />,
    );

    const classes = container.firstElementChild?.className ?? "";
    expect(classes).toContain("rounded-full");
    expect(classes).toContain("animate-pulse");
  });

  it("repassa atributos extras para a div", () => {
    const { container } = render(<Skeleton data-testid="carregando" />);

    expect(container.querySelector('[data-testid="carregando"]')).not.toBeNull();
  });
});

describe("composicoes de skeleton", () => {
  it("monta card, KPI, perfil e dashboard", () => {
    const { container } = render(
      <>
        <SkeletonCard />
        <SkeletonKPICard />
        <SkeletonProfile />
        <SkeletonDashboard />
      </>,
    );

    expect(container.querySelectorAll("div").length).toBeGreaterThan(20);
  });

  it("tabela renderiza uma celula por coluna em cada linha mais o cabecalho", () => {
    const { container } = render(<SkeletonTable rows={3} cols={2} />);

    // 1 linha de cabecalho + 3 linhas, 2 celulas em cada.
    expect(container.querySelectorAll(".h-4.flex-1")).toHaveLength(8);
  });

  it("lista respeita a quantidade de itens pedida", () => {
    const { container } = render(<SkeletonList items={4} />);

    expect(container.querySelectorAll(".rounded-xl.border")).toHaveLength(4);
  });

  it("grafico desenha uma barra por altura fixa", () => {
    const { container } = render(<SkeletonChart />);

    const barras = Array.from(container.querySelectorAll("div")).filter(
      (el) => (el as HTMLElement).style.height.endsWith("%"),
    );
    expect(barras).toHaveLength(12);
  });
});
