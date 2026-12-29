import { describe, expect, it } from "vitest";
import { entregasJaUsadas, itensPendentes } from "./conciliacaoSemDuplicar";

// E590: rodar a conciliacao automatica de novo nao pode apontar uma segunda
// fatura para a mesma entrega. Era isso que permitia pagar duas vezes.

describe("entregasJaUsadas", () => {
  it("entrega de item conciliado fica presa e nao volta a casar", () => {
    const usadas = entregasJaUsadas([
      { item_sistema_id: "e1", status: "conciliado" },
    ]);
    expect(usadas.has("e1")).toBe(true);
    expect(usadas.size).toBe(1);
  });

  it("divergencia tambem ocupa a entrega: o valor foi questionado, nao liberado", () => {
    const usadas = entregasJaUsadas([
      { item_sistema_id: "e2", status: "divergencia" },
    ]);
    expect(usadas.has("e2")).toBe(true);
  });

  it("pendente e ignorado nao ocupam entrega nenhuma", () => {
    const usadas = entregasJaUsadas([
      { item_sistema_id: null, status: "pendente" },
      { item_sistema_id: "e3", status: "pendente" },
      { item_sistema_id: "e4", status: "ignorado" },
    ]);
    expect(usadas.size).toBe(0);
  });

  it("a mesma entrega em duas linhas aparece uma vez so", () => {
    const usadas = entregasJaUsadas([
      { item_sistema_id: "e5", status: "conciliado" },
      { item_sistema_id: "e5", status: "divergencia" },
    ]);
    expect([...usadas]).toEqual(["e5"]);
  });
});

describe("itensPendentes", () => {
  it("tira do cruzamento o que ja tem resultado gravado", () => {
    const itens = [
      { id: "i1", status: "pendente" },
      { id: "i2", status: "conciliado" },
      { id: "i3", status: "divergencia" },
      { id: "i4", status: "ignorado" },
    ];
    expect(itensPendentes(itens).map((i) => i.id)).toEqual(["i1"]);
  });
});