import { beforeEach, describe, expect, it } from "vitest";
import {
  CHAVE_USOS,
  haTrabalhoEmAndamento,
  marcarEdicao,
  registrarUso,
  usosDoApp,
} from "./momentoSeguro";

describe("momento seguro para atualizar (etapa 125)", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
    (document.activeElement as HTMLElement | null)?.blur?.();
  });

  it("sem nada aberto nem em foco, e momento seguro", () => {
    expect(haTrabalhoEmAndamento()).toBeFalsy();
  });

  it("com formulario em edicao, nao e momento seguro", () => {
    marcarEdicao(true);
    expect(haTrabalhoEmAndamento()).toBe(true);
    marcarEdicao(false);
    expect(haTrabalhoEmAndamento()).toBeFalsy();
  });

  it("com duas edicoes, a marca so sai quando as duas encerram", () => {
    marcarEdicao(true);
    marcarEdicao(true);
    marcarEdicao(false);
    expect(haTrabalhoEmAndamento()).toBe(true);
    marcarEdicao(false);
    expect(haTrabalhoEmAndamento()).toBeFalsy();
  });

  it("com dialogo aberto, nao e momento seguro", () => {
    const dlg = document.createElement("div");
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("data-state", "open");
    document.body.appendChild(dlg);
    expect(haTrabalhoEmAndamento()).toBe(true);
  });

  it("com campo em foco (digitando), nao e momento seguro", () => {
    const campo = document.createElement("input");
    document.body.appendChild(campo);
    campo.focus();
    expect(haTrabalhoEmAndamento()).toBe(true);
  });

  it("conta os usos do app", () => {
    expect(usosDoApp()).toBe(0);
    expect(registrarUso()).toBe(1);
    expect(registrarUso()).toBe(2);
    expect(localStorage.getItem(CHAVE_USOS)).toBe("2");
  });
});
