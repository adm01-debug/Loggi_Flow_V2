import { describe, it, expect, beforeEach } from "vitest";
import {
  gatilhoDaSecao,
  irParaPonta,
  moverFocoNoMenu,
  secaoDoItem,
} from "./menuTeclado";

function montarMenu() {
  document.body.innerHTML = `
    <nav id="menu">
      <div data-secao-id="overview">
        <button data-gatilho-secao="overview">Visao geral</button>
        <div>
          <a href="/dashboard">Dashboard</a>
          <a href="/central-rastreamento">Central</a>
        </div>
      </div>
      <div data-secao-id="operacao">
        <button data-gatilho-secao="operacao">Operacao</button>
        <div>
          <a href="/coletas">Coletas</a>
        </div>
      </div>
    </nav>`;
  return document.getElementById("menu") as HTMLElement;
}

describe("menuTeclado — etapa 139", () => {
  let menu: HTMLElement;
  beforeEach(() => {
    menu = montarMenu();
  });

  it("seta desce e sobe pelos itens do menu", () => {
    const gatilho = gatilhoDaSecao(menu, "overview")!;
    gatilho.focus();
    expect(moverFocoNoMenu(menu, gatilho, 1)).toBe(true);
    expect(document.activeElement?.getAttribute("href")).toBe("/dashboard");
    expect(moverFocoNoMenu(menu, document.activeElement as HTMLElement, 1)).toBe(
      true,
    );
    expect(document.activeElement?.getAttribute("href")).toBe(
      "/central-rastreamento",
    );
    expect(moverFocoNoMenu(menu, document.activeElement as HTMLElement, -1)).toBe(
      true,
    );
    expect(document.activeElement?.getAttribute("href")).toBe("/dashboard");
  });

  it("para no limite em vez de escapar para o conteudo", () => {
    const ultimo = menu.querySelector('a[href="/coletas"]') as HTMLElement;
    ultimo.focus();
    expect(moverFocoNoMenu(menu, ultimo, 1)).toBe(false);
    expect(document.activeElement).toBe(ultimo);
  });

  it("Home e End vao as pontas", () => {
    irParaPonta(menu, true);
    expect(document.activeElement?.getAttribute("href")).toBe("/coletas");
    irParaPonta(menu, false);
    expect(document.activeElement?.getAttribute("data-gatilho-secao")).toBe(
      "overview",
    );
  });

  it("acha a secao dona do item focado e o gatilho dela", () => {
    const item = menu.querySelector('a[href="/coletas"]') as HTMLElement;
    expect(secaoDoItem(item)).toBe("operacao");
    expect(gatilhoDaSecao(menu, "operacao")?.textContent).toBe("Operacao");
    expect(secaoDoItem(null)).toBeNull();
  });
});
