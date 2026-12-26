import { render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { Search } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Input } from "./input";

/**
 * E015 do PLANO-150: o ícone posto do lado de fora, antes do Input, ficava
 * por baixo do campo (que tinha fundo próprio e `relative z-0`). O ícone vai
 * na prop `leftIcon`, que o Input desenha por cima do campo.
 */
function arquivosTsx(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) return arquivosTsx(caminho);
    return caminho.endsWith(".tsx") ? [caminho] : [];
  });
}

describe("Input com ícone à esquerda (E015)", () => {
  it("desenha o ícone de leftIcon dentro do campo, com o recuo do texto", () => {
    render(
      <Input
        aria-label="Buscar"
        leftIcon={<Search data-testid="lupa" className="h-4 w-4" />}
      />,
    );

    const campo = screen.getByRole("textbox", { name: "Buscar" });
    const lupa = screen.getByTestId("lupa");
    expect(campo.className).toContain("pl-10");
    expect(campo.parentElement).toContainElement(lupa);
    expect(lupa.parentElement?.className).toContain("z-10");
  });

  it("o campo não fica empilhado por cima de quem vem antes dele", () => {
    render(<Input aria-label="Nome" />);

    const classes = screen.getByRole("textbox", { name: "Nome" }).classList;
    expect(classes.contains("relative")).toBe(false);
    expect(classes.contains("z-0")).toBe(false);
  });

  it("não desenha o brilho de foco por trás do campo", () => {
    const { container } = render(<Input aria-label="Nome" />);

    expect(container.querySelector(".blur-sm")).toBeNull();
  });

  it("nenhuma tela põe um ícone solto com absolute logo antes do Input", () => {
    const iconeSolto =
      /<\w+\s+className="[^"]*\babsolute\b[^"]*\bleft-[^"]*"\s*\/>\s*<Input\b/;
    const ofensores = arquivosTsx(resolve(process.cwd(), "src")).filter(
      (arquivo) => iconeSolto.test(readFileSync(arquivo, "utf8")),
    );

    expect(ofensores).toEqual([]);
  });
});
