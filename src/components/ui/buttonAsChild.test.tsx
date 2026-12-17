import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./button";

describe("Button asChild", () => {
  it("renderiza o filho como o proprio elemento, sem quebrar", () => {
    render(
      <Button asChild variant="outline">
        <a href="https://exemplo.test/comprovante.pdf">Ver comprovante</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Ver comprovante" });
    expect(link.getAttribute("href")).toBe(
      "https://exemplo.test/comprovante.pdf",
    );
  });

  it("mantem o estilo da variante no filho", () => {
    render(
      <Button asChild variant="destructive" size="sm">
        <a href="#x">Remover</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Remover" });
    expect(link.className).toContain("relative");
    expect(link.className.length).toBeGreaterThan(0);
  });

  it("sem asChild continua sendo um button com o conteudo dentro", () => {
    render(<Button>Salvar</Button>);
    expect(screen.getByRole("button", { name: "Salvar" })).toBeInTheDocument();
  });
});
