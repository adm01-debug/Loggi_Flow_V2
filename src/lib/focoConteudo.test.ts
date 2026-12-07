import { describe, expect, it } from "vitest";
import { ID_CONTEUDO_PRINCIPAL, irParaConteudoPrincipal } from "./focoConteudo";

describe("irParaConteudoPrincipal", () => {
  it("foca o main e devolve true", () => {
    const main = document.createElement("main");
    main.id = ID_CONTEUDO_PRINCIPAL;
    main.tabIndex = -1;
    document.body.appendChild(main);

    expect(irParaConteudoPrincipal()).toBe(true);
    expect(document.activeElement).toBe(main);

    main.remove();
  });

  it("devolve false quando a tela não tem conteúdo principal", () => {
    expect(irParaConteudoPrincipal()).toBe(false);
  });
});
