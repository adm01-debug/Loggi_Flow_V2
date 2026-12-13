import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CAPACIDADES,
  celulaDaMatriz,
  colunasDaMatriz,
  resumoDaMatriz,
  type Capacidade,
} from "./matrizCapacidades";

const REGISTRO = readFileSync(
  join(process.cwd(), "supabase/functions/_shared/carrierRegistry.ts"),
  "utf8",
);

const OPERACOES = [
  "quote",
  "book",
  "pickup",
  "track",
  "proof",
  "cancel",
  "coverage",
  "invoices",
] as const;

/** Operações que o registro declara para o slug, lidas do próprio arquivo. */
function operacoesDoRegistro(slug: string): Capacidade[] {
  const inicio = REGISTRO.indexOf(`slug: "${slug}"`);
  expect(inicio).toBeGreaterThan(-1);
  const trecho = REGISTRO.slice(inicio, REGISTRO.indexOf("});", inicio));
  return OPERACOES.filter((op) => new RegExp(`[{, ]${op}:`).test(trecho));
}

describe("matriz de capacidades (etapa 174)", () => {
  it("toda operação do contrato tem coluna na matriz", () => {
    expect(CAPACIDADES.map((c) => c.operacao)).toEqual([...OPERACOES]);
  });

  it("cada coluna traz o nome da operação do gateway", () => {
    const colunas = colunasDaMatriz();
    expect(colunas.map((c) => c.operacao)).toEqual([...OPERACOES]);
    expect(colunas.every((c) => c.label.trim().length > 0)).toBe(true);
  });

  it("as capacidades que o registro declara para a Braspress aparecem ligadas", () => {
    const declaradas = operacoesDoRegistro("braspress");
    expect(declaradas).toEqual(["quote", "track"]);
    for (const op of OPERACOES) {
      const celula = celulaDaMatriz(declaradas, op);
      expect(celula.disponivel).toBe(declaradas.includes(op));
    }
  });

  it("a Rodonaves não fica atrás: sete operações ligadas e fatura desligada", () => {
    const declaradas = operacoesDoRegistro("rodonaves");
    expect(declaradas).toHaveLength(7);
    expect(celulaDaMatriz(declaradas, "invoices").disponivel).toBe(false);
  });

  it("resume quantas capacidades o cadastro pode usar", () => {
    const resumo = resumoDaMatriz([["quote", "track"], [], ["book"]]);
    expect(resumo).toEqual({ disponiveis: 3, total: 24 });
  });

  it("nunca dá capacidade a quem não declarou", () => {
    expect(celulaDaMatriz([], "quote").disponivel).toBe(false);
  });
});