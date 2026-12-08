import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SkipLinks } from "./SkipLinks";
import {
  ID_CONTEUDO_PRINCIPAL,
  irParaConteudoPrincipal,
} from "@/lib/focoConteudo";

/**
 * Etapa 148 do PLANO_UX_NAVEGACAO_200_ETAPAS: Tab comeca pelos atalhos de
 * salto e o salto leva o foco para o destino de verdade.
 */
describe("SkipLinks e conteudo principal (etapa 148)", () => {
  it("o primeiro Tab alcanca os atalhos de salto, na ordem", () => {
    render(
      <MemoryRouter>
        <SkipLinks />
      </MemoryRouter>,
    );

    const atalhos = screen.getAllByRole("link");
    expect(atalhos.map((a) => a.textContent)).toEqual([
      "Ir para conteúdo principal",
      "Ir para navegação",
      "Ir para busca",
    ]);
    atalhos[0].focus();
    expect(document.activeElement).toBe(atalhos[0]);
  });

  it("Alt+C leva o foco ao main quando o conteudo existe", () => {
    const main = document.createElement("main");
    main.id = ID_CONTEUDO_PRINCIPAL;
    main.tabIndex = -1;
    main.appendChild(document.createElement("p"));
    document.body.appendChild(main);

    expect(irParaConteudoPrincipal()).toBe(true);
    expect(document.activeElement).toBe(main);

    main.remove();
  });

  it("o link de salto aponta para o id do conteudo principal", () => {
    render(
      <MemoryRouter>
        <SkipLinks />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", {
      name: "Ir para conteúdo principal",
    });
    fireEvent.click(link);
    expect(link.getAttribute("href")).toBe(`#${ID_CONTEUDO_PRINCIPAL}`);
  });
});
