import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  CardGridSkeleton,
  CardSkeleton,
  ChartSkeleton,
  DashboardSkeleton,
  FormSkeleton,
  FullPageSkeleton,
  ListItemSkeleton,
  NotificationSkeleton,
  PageSkeleton,
  ProfileSkeleton,
  SearchResultsSkeleton,
  Skeleton,
  SkeletonPremium,
  StatCardSkeleton,
  StatsGridSkeleton,
  TableRowSkeleton,
  TableSkeleton,
} from "./skeletons";

describe("Skeleton", () => {
  it("usa shimmer e variante default por padrao", () => {
    const { container } = render(<Skeleton className="extra" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("rounded-md");
    expect(el.className).toContain("after:animate-shimmer");
    expect(el.className).not.toContain("animate-pulse");
    expect(el.className).toContain("extra");
  });

  it("sem shimmer usa animate-pulse", () => {
    const { container } = render(<Skeleton shimmer={false} />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("animate-pulse");
    expect(el.className).not.toContain("after:animate-shimmer");
  });

  it.each([
    ["circular", "rounded-full"],
    ["rectangular", "rounded-none"],
    ["text", "h-4"],
  ] as const)("variante %s aplica a classe %s", (variant, cls) => {
    const { container } = render(<Skeleton variant={variant} />);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      cls,
    );
  });
});

describe("SkeletonPremium", () => {
  it("renderiza container com a classe recebida e o brilho interno", () => {
    const { container } = render(<SkeletonPremium className="w-10" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain("w-10");
    expect(el.querySelector(".animate-shimmer")).not.toBeNull();
  });
});

describe("skeletons compostos", () => {
  it("CardSkeleton repassa className e contem avatar circular", () => {
    const { container } = render(<CardSkeleton className="meu-card" />);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "meu-card",
    );
    expect(container.querySelectorAll(".rounded-full").length).toBeGreaterThan(
      0,
    );
  });

  it("TableRowSkeleton gera tantas celulas quanto colunas", () => {
    const { container } = render(
      <table>
        <tbody>
          <TableRowSkeleton columns={3} />
        </tbody>
      </table>,
    );
    expect(container.querySelectorAll("td")).toHaveLength(3);
  });

  it("TableRowSkeleton usa 5 colunas por padrao", () => {
    const { container } = render(
      <table>
        <tbody>
          <TableRowSkeleton />
        </tbody>
      </table>,
    );
    expect(container.querySelectorAll("td")).toHaveLength(5);
  });

  it("TableSkeleton gera cabecalho e linhas conforme props", () => {
    const { container } = render(
      <TableSkeleton rows={2} columns={4} className="tabela" />,
    );
    expect(container.querySelectorAll("thead th")).toHaveLength(4);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
    expect(container.querySelectorAll("tbody td")).toHaveLength(8);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "tabela",
    );
    const firstCell = container.querySelector("tbody td") as HTMLElement;
    expect(firstCell.firstElementChild?.className).toContain("w-32");
  });

  it("TableSkeleton usa 5x5 por padrao", () => {
    const { container } = render(<TableSkeleton />);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(5);
    expect(container.querySelectorAll("thead th")).toHaveLength(5);
  });

  it("StatCardSkeleton aceita className", () => {
    const { container } = render(<StatCardSkeleton className="stat" />);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "stat",
    );
  });

  it("StatsGridSkeleton respeita count e usa 4 por padrao", () => {
    const a = render(<StatsGridSkeleton count={2} className="grade" />);
    expect(a.container.firstElementChild?.children).toHaveLength(2);
    expect((a.container.firstElementChild as HTMLElement).className).toContain(
      "grade",
    );
    const b = render(<StatsGridSkeleton />);
    expect(b.container.firstElementChild?.children).toHaveLength(4);
  });

  it("CardGridSkeleton respeita count e usa 6 por padrao", () => {
    const a = render(<CardGridSkeleton count={3} />);
    expect(a.container.firstElementChild?.children).toHaveLength(3);
    const b = render(<CardGridSkeleton />);
    expect(b.container.firstElementChild?.children).toHaveLength(6);
  });

  it("FormSkeleton gera um bloco por campo mais a barra de botoes", () => {
    const { container } = render(<FormSkeleton fields={3} />);
    expect(container.firstElementChild?.children).toHaveLength(4);
    const padrao = render(<FormSkeleton />);
    expect(padrao.container.firstElementChild?.children).toHaveLength(5);
  });

  it("ProfileSkeleton renderiza 3 colunas de estatisticas", () => {
    const { container } = render(<ProfileSkeleton className="perfil" />);
    expect(container.querySelectorAll(".grid-cols-3 > div")).toHaveLength(3);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "perfil",
    );
  });

  it("ListItemSkeleton e NotificationSkeleton repassam className", () => {
    const a = render(<ListItemSkeleton className="item" />);
    expect((a.container.firstElementChild as HTMLElement).className).toContain(
      "item",
    );
    const b = render(<NotificationSkeleton className="notif" />);
    expect((b.container.firstElementChild as HTMLElement).className).toContain(
      "notif",
    );
  });

  it("SearchResultsSkeleton respeita count e usa 5 por padrao", () => {
    const a = render(<SearchResultsSkeleton count={2} className="busca" />);
    expect(a.container.firstElementChild?.children).toHaveLength(2);
    expect((a.container.firstElementChild as HTMLElement).className).toContain(
      "busca",
    );
    const b = render(<SearchResultsSkeleton />);
    expect(b.container.firstElementChild?.children).toHaveLength(5);
  });

  it("ChartSkeleton bar gera 7 barras", () => {
    const { container } = render(<ChartSkeleton />);
    expect(container.querySelectorAll(".items-end > div")).toHaveLength(7);
  });

  it("ChartSkeleton line gera a linha base e nao gera barras", () => {
    const { container } = render(<ChartSkeleton type="line" />);
    expect(container.querySelector(".h-px")).not.toBeNull();
    expect(container.querySelector(".items-end")).toBeNull();
  });

  it("ChartSkeleton pie gera circulo grande", () => {
    const { container } = render(
      <ChartSkeleton type="pie" className="pizza" />,
    );
    expect(container.querySelector(".w-40.h-40")).not.toBeNull();
    expect(container.querySelector(".items-end")).toBeNull();
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "pizza",
    );
  });

  it("DashboardSkeleton compoe estatisticas, 2 graficos e tabela", () => {
    const { container } = render(<DashboardSkeleton className="dash" />);
    expect(container.querySelector("table")).not.toBeNull();
    expect(container.querySelectorAll(".grid-cols-2 > div")).toHaveLength(4);
    expect(container.querySelector(".h-px")).not.toBeNull();
    expect(container.querySelector(".items-end")).not.toBeNull();
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "dash",
    );
  });

  it("PageSkeleton compoe estatisticas e grade de 6 cards", () => {
    const { container } = render(<PageSkeleton className="pagina" />);
    expect(container.querySelectorAll(".grid-cols-2 > div")).toHaveLength(4);
    expect(
      container.querySelectorAll(".md\\:grid-cols-2.lg\\:grid-cols-3 > div"),
    ).toHaveLength(6);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "pagina",
    );
  });

  it("FullPageSkeleton ocupa a tela e inclui tabela", () => {
    const { container } = render(<FullPageSkeleton />);
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "min-h-screen",
    );
    expect(container.querySelector("table")).not.toBeNull();
  });
});
