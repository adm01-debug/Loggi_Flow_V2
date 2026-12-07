import { describe, expect, it } from "vitest";
import { ilikeOr } from "./filtroPostgrest";

describe("ilikeOr", () => {
  it("monta um ilike por campo com o termo entre aspas", () => {
    expect(ilikeOr(["numero_coleta", "codigo_rastreamento"], "ABC")).toBe(
      'numero_coleta.ilike."%ABC%",codigo_rastreamento.ilike."%ABC%"',
    );
  });

  it("escapa aspas duplas do termo digitado", () => {
    expect(ilikeOr(["nome"], 'a"b')).toBe('nome.ilike."%a\\"b%"');
  });

  it("escapa barra invertida antes da aspa", () => {
    expect(ilikeOr(["nome"], 'a\\"b')).toBe('nome.ilike."%a\\\\\\"b%"');
  });

  it("deixa virgula, parentese e ponto como texto literal", () => {
    expect(ilikeOr(["nome"], "Silva, (Filial) Ltda.")).toBe(
      'nome.ilike."%Silva, (Filial) Ltda.%"',
    );
  });
});
