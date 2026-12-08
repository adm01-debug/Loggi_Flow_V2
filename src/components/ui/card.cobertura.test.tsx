import { describe, expect, it } from "vitest";
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  GlassCard,
  MagneticCard,
  StatCard,
  cardVariants,
} from "./card";

describe("Card e partes", () => {
  it("Card aplica variante, tamanho e hover e repassa ref e props", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Card
        ref={ref}
        variant="glass"
        size="lg"
        hover="lift"
        className="extra"
        data-testid="card"
      >
        conteudo
      </Card>,
    );
    const el = screen.getByTestId("card");
    expect(ref.current).toBe(el);
    expect(el.className).toContain("backdrop-blur-2xl");
    expect(el.className).toContain("sm:p-8");
    expect(el.className).toContain("hover:-translate-y-1");
    expect(el.className).toContain("extra");
    expect(el.textContent).toBe("conteudo");
  });

  it("Card sem props usa a variante default", () => {
    render(<Card data-testid="card" />);
    expect(screen.getByTestId("card").className).toContain("bg-card");
    expect(cardVariants()).toContain("rounded-xl");
  });

  it("CardHeader so aplica o degrade com gradient", () => {
    const { rerender } = render(<CardHeader data-testid="h" />);
    expect(screen.getByTestId("h").className).not.toContain("bg-gradient-to-r");
    rerender(<CardHeader data-testid="h" gradient />);
    expect(screen.getByTestId("h").className).toContain("bg-gradient-to-r");
  });

  it("CardTitle renderiza h3 e aplica texto com degrade", () => {
    const { rerender } = render(<CardTitle>Titulo</CardTitle>);
    const h3 = screen.getByRole("heading", { level: 3, name: "Titulo" });
    expect(h3.className).not.toContain("bg-clip-text");
    rerender(<CardTitle gradient>Titulo</CardTitle>);
    expect(
      screen.getByRole("heading", { level: 3, name: "Titulo" }).className,
    ).toContain("bg-clip-text");
  });

  it("CardDescription e CardContent renderizam o conteudo", () => {
    render(
      <div>
        <CardDescription>desc</CardDescription>
        <CardContent data-testid="c" className="x">
          corpo
        </CardContent>
      </div>,
    );
    expect(screen.getByText("desc").tagName).toBe("P");
    expect(screen.getByTestId("c").className).toContain("x");
  });

  it("CardFooter so mostra a borda com separated", () => {
    const { rerender } = render(<CardFooter data-testid="f" />);
    expect(screen.getByTestId("f").className).not.toContain("border-t");
    rerender(<CardFooter data-testid="f" separated />);
    expect(screen.getByTestId("f").className).toContain("border-t");
  });
});

describe("StatCard", () => {
  it("mostra rotulo e valor sem icone nem tendencia", () => {
    const { container } = render(<StatCard label="Entregas" value={42} />);
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByText("Entregas")).toBeTruthy();
    expect(container.querySelector(".bg-muted\\/50")).toBeNull();
    expect(container.querySelector(".text-success")).toBeNull();
  });

  it("mostra icone e tendencia de alta com seta e cor de sucesso", () => {
    render(
      <StatCard
        label="x"
        value="1"
        icon={<svg data-testid="ico" />}
        trend={{ value: "5%", direction: "up" }}
      />,
    );
    expect(screen.getByTestId("ico")).toBeTruthy();
    const trend = screen.getByText(/5%/);
    expect(trend.textContent).toBe("↑5%");
    expect(trend.className).toContain("text-success");
  });

  it("tendencia de queda usa seta para baixo e cor destrutiva", () => {
    render(
      <StatCard
        label="x"
        value="1"
        trend={{ value: "2%", direction: "down" }}
      />,
    );
    const trend = screen.getByText(/2%/);
    expect(trend.textContent).toBe("↓2%");
    expect(trend.className).toContain("text-destructive");
  });

  it("tendencia neutra nao tem seta", () => {
    render(
      <StatCard
        label="x"
        value="1"
        trend={{ value: "0%", direction: "neutral" }}
      />,
    );
    const trend = screen.getByText("0%");
    expect(trend.className).toContain("text-muted-foreground");
  });

  it.each([
    ["success", "bg-success/5"],
    ["warning", "bg-warning/5"],
    ["danger", "bg-destructive/5"],
  ] as const)("variante %s aplica %s", (variant, cls) => {
    render(<StatCard label="x" value="1" variant={variant} data-testid="s" />);
    expect(screen.getByTestId("s").className).toContain(cls);
  });
});

describe("MagneticCard", () => {
  it("renderiza os filhos e o brilho por padrao", () => {
    const { container } = render(<MagneticCard>dentro</MagneticCard>);
    expect(screen.getByText("dentro")).toBeTruthy();
    expect(container.querySelector(".pointer-events-none.z-10")).not.toBeNull();
  });

  it("sem glare nao renderiza a camada de brilho", () => {
    const { container } = render(
      <MagneticCard glare={false} className="mag">
        dentro
      </MagneticCard>,
    );
    expect(container.querySelector(".pointer-events-none.z-10")).toBeNull();
    expect((container.firstElementChild as HTMLElement).className).toContain(
      "mag",
    );
  });

  it("mouse move e leave nao quebram a renderizacao", () => {
    const { container } = render(<MagneticCard>dentro</MagneticCard>);
    const root = container.firstElementChild as HTMLElement;
    fireEvent.mouseMove(root, { clientX: 10, clientY: 10 });
    fireEvent.mouseLeave(root);
    expect(screen.getByText("dentro")).toBeTruthy();
  });
});

describe("GlassCard", () => {
  it("usa blur lg por padrao", () => {
    render(<GlassCard data-testid="g">vidro</GlassCard>);
    const el = screen.getByTestId("g");
    expect(el.className).toContain("backdrop-blur-lg");
    expect(el.textContent).toBe("vidro");
  });

  it("aplica o blur informado", () => {
    render(
      <GlassCard data-testid="g" blur="xl">
        x
      </GlassCard>,
    );
    const el = screen.getByTestId("g");
    expect(el.className).toContain("backdrop-blur-xl");
  });
});
