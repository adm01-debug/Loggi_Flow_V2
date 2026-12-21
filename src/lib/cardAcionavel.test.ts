import { describe, expect, it, vi } from "vitest";
import { createElement, type KeyboardEvent } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  ACIONAVEL,
  FOCO_ACIONAVEL,
  onKeyDownAcionavel,
  teclaAtiva,
} from "./cardAcionavel";

function Cartao({ acao }: { acao: () => void }) {
  return createElement(
    "div",
    {
      "data-testid": "cartao",
      onKeyDown: onKeyDownAcionavel(acao),
      onClick: acao,
    },
    createElement("span", null, "conteudo"),
    createElement("button", { "data-testid": "filho" }, "filho"),
    createElement("input", { "data-testid": "campo", type: "checkbox" }),
  );
}

describe("onKeyDownAcionavel", () => {
  it("Enter e Espaco acionam o cartao", () => {
    const acao = vi.fn();
    render(createElement(Cartao, { acao }));
    fireEvent.keyDown(screen.getByTestId("cartao"), { key: "Enter" });
    fireEvent.keyDown(screen.getByTestId("cartao"), { key: " " });
    expect(acao).toHaveBeenCalledTimes(2);
  });

  it("outra tecla nao aciona", () => {
    const acao = vi.fn();
    render(createElement(Cartao, { acao }));
    fireEvent.keyDown(screen.getByTestId("cartao"), { key: "a" });
    expect(acao).not.toHaveBeenCalled();
  });

  it("tecla dentro de botao ou campo do cartao pertence ao controle", () => {
    const acao = vi.fn();
    render(createElement(Cartao, { acao }));
    fireEvent.keyDown(screen.getByTestId("filho"), { key: "Enter" });
    fireEvent.keyDown(screen.getByTestId("campo"), { key: " " });
    expect(acao).not.toHaveBeenCalled();
  });

  it("aceita lista de controles aninhados propria", () => {
    const acao = vi.fn();
    render(createElement(Cartao, { acao }));
    const handler = onKeyDownAcionavel(acao, "[data-ignorar]");
    const preventDefault = vi.fn();
    handler({
      key: "Enter",
      target: screen.getByTestId("filho"),
      currentTarget: screen.getByTestId("cartao"),
      preventDefault,
    } as unknown as KeyboardEvent);
    expect(acao).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalled();
  });
});

describe("teclaAtiva", () => {
  it("reconhece Enter, Espaco e Spacebar", () => {
    expect(teclaAtiva({ key: "Enter" })).toBe(true);
    expect(teclaAtiva({ key: " " })).toBe(true);
    expect(teclaAtiva({ key: "Spacebar" })).toBe(true);
    expect(teclaAtiva({ key: "Escape" })).toBe(false);
  });
});

describe("constantes de acessibilidade", () => {
  it("cartao e botao tabulavel com foco visivel", () => {
    expect(ACIONAVEL).toEqual({ role: "button", tabIndex: 0 });
    expect(FOCO_ACIONAVEL).toContain("focus-visible:ring-2");
  });
});
