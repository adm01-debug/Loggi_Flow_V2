import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAVE_FILA,
  assinarFila,
  descreverOperacao,
  gravarFila,
  lerFila,
  removerDaFila,
} from "./filaPendencias";

const operacao = (id: string) => ({
  id,
  type: "update" as const,
  entity: "entrega",
  data: { status: "entregue" },
  timestamp: Date.now(),
});

describe("fila de pendencias (etapas 123/124)", () => {
  beforeEach(() => localStorage.clear());

  it("le fila vazia e descarta conteudo invalido", () => {
    expect(lerFila()).toEqual([]);
    localStorage.setItem(CHAVE_FILA, "{nao e json");
    expect(lerFila()).toEqual([]);
  });

  it("grava e remove pelo id", () => {
    gravarFila([operacao("a"), operacao("b")]);
    expect(lerFila()).toHaveLength(2);
    expect(removerDaFila("a").map((o) => o.id)).toEqual(["b"]);
  });

  it("avisa quem assina quando a fila muda", () => {
    const ouvinte = vi.fn();
    const cancelar = assinarFila(ouvinte);
    gravarFila([operacao("c")]);
    expect(ouvinte).toHaveBeenCalled();
    cancelar();
    gravarFila([]);
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it("descreve a operacao em linguagem de negocio", () => {
    expect(descreverOperacao(operacao("x"))).toBe("Alterar Entrega");
  });
});
