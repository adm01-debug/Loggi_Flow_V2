import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Progress } from "./progress";

describe("Progress acessivel", () => {
  it("expõe role progressbar com nome e valor limitado a 100", () => {
    render(<Progress value={140} aria-label="Progresso de XP" />);
    const barra = screen.getByRole("progressbar", { name: "Progresso de XP" });
    expect(barra).toHaveAttribute("aria-valuenow", "100");
    expect(barra).toHaveAttribute("aria-valuemax", "100");
  });

  it("usa label e valueLabel como nome quando aria-label nao e passado", () => {
    render(<Progress value={30} label="Meta" valueLabel="3 de 10" />);
    expect(
      screen.getByRole("progressbar", { name: "Meta: 3 de 10" }),
    ).toBeInTheDocument();
  });

  it("nunca fica sem nome acessivel", () => {
    render(<Progress value={0} />);
    expect(
      screen.getByRole("progressbar", { name: "Progresso" }),
    ).toBeInTheDocument();
  });
});
