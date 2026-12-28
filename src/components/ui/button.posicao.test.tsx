import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./button";

const classes = (el: Element) => el.className.split(/\s+/);

describe("Button respeita a posição pedida por quem chama", () => {
  it.each(["absolute", "fixed", "sticky"])(
    "mantém %s sem somar relative",
    (posicao) => {
      render(<Button className={`${posicao} right-4`}>Ajuda</Button>);
      const lista = classes(screen.getByRole("button", { name: "Ajuda" }));
      expect(lista).toContain(posicao);
      expect(lista).not.toContain("relative");
    },
  );

  it("mantém a posição também com asChild", () => {
    render(
      <Button asChild className="fixed bottom-4">
        <a href="#ajuda">Ajuda</a>
      </Button>,
    );
    const lista = classes(screen.getByRole("link", { name: "Ajuda" }));
    expect(lista).toContain("fixed");
    expect(lista).not.toContain("relative");
  });

  it("sem posição pedida continua relative e recortando o ripple", () => {
    render(<Button>Salvar</Button>);
    const lista = classes(screen.getByRole("button", { name: "Salvar" }));
    expect(lista).toContain("relative");
    expect(lista).toContain("overflow-hidden");
  });

  it("os estados de sucesso e erro continuam vencendo a classe de quem chama", () => {
    const { rerender } = render(
      <Button loading="success" className="!bg-primary">
        Salvar
      </Button>,
    );
    expect(classes(screen.getByRole("button"))).toContain("!bg-success/20");
    rerender(
      <Button loading="error" className="!text-primary">
        Salvar
      </Button>,
    );
    expect(classes(screen.getByRole("button"))).toContain("!text-destructive");
  });
});
