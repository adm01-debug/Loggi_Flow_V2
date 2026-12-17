import { describe, expect, it } from "vitest";
import {
  optionalString,
  requireEnum,
  requireNumber,
  requireString,
  ValidationError,
} from "../../supabase/functions/_shared/validate";

// Antes este arquivo testava uma regex de UUID escrita nele mesmo e um
// JSON.parse local: nenhum código de produção era exercitado (ficha 11-01).
// Agora joga entrada hostil nos validadores que TODA edge function usa
// (supabase/functions/_shared/validate.ts) e cobra o contrato: entrada ruim sai
// como ValidationError com o campo culpado, nunca como crash ou valor aceito.

/** Valores hostis que já chegaram em payload de webhook/API. */
const HOSTIS: unknown[] = [
  undefined,
  null,
  "",
  "   ",
  0,
  -1,
  NaN,
  Infinity,
  true,
  false,
  [],
  {},
  { toString: () => "x" },
  () => "x",
  Symbol("x"),
  123n,
  "../../etc/passwd",
  "<script>alert(1)</script>",
  "'; DROP TABLE entregas;--",
  "\u0000",
  "a".repeat(10_000),
];

describe("requireString sob entrada hostil", () => {
  it("só aceita string não vazia; o resto vira ValidationError", () => {
    for (const valor of HOSTIS) {
      const chamada = () => requireString({ campo: valor as never }, "campo");
      if (typeof valor === "string" && valor.trim().length > 0) {
        expect(chamada()).toBe(valor);
      } else {
        expect(chamada).toThrow(ValidationError);
      }
    }
  });

  it("o erro aponta o campo culpado", () => {
    try {
      requireString({}, "cnpj");
      expect.unreachable("deveria ter lançado");
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect((err as ValidationError).message).toContain("cnpj");
    }
  });

  it("respeita minLength, maxLength e pattern", () => {
    expect(() => requireString({ a: "ab" }, "a", { minLength: 3 })).toThrow(
      ValidationError,
    );
    expect(() => requireString({ a: "abcd" }, "a", { maxLength: 3 })).toThrow(
      ValidationError,
    );
    expect(() =>
      requireString({ a: "abc" }, "a", { pattern: /^\d+$/ }),
    ).toThrow(ValidationError);
    expect(requireString({ a: "123" }, "a", { pattern: /^\d+$/ })).toBe("123");
  });
});

describe("requireNumber sob entrada hostil", () => {
  it("recusa não-número, NaN e Infinity (sem coagir null/''/true/[])", () => {
    for (const valor of HOSTIS) {
      const chamada = () => requireNumber({ campo: valor as never }, "campo");
      const aceitavel =
        (typeof valor === "number" && Number.isFinite(valor)) ||
        (typeof valor === "string" &&
          valor.trim() !== "" &&
          Number.isFinite(Number(valor)));
      if (aceitavel) {
        expect(chamada()).toBe(Number(valor));
      } else {
        expect(chamada).toThrow(ValidationError);
      }
    }
  });

  it("aceita número em string, porque payload de parceiro manda assim", () => {
    expect(requireNumber({ n: "12.5" }, "n")).toBe(12.5);
    expect(requireNumber({ n: " 7 " }, "n")).toBe(7);
  });

  it("respeita min e max", () => {
    expect(() => requireNumber({ n: 0 }, "n", { min: 1 })).toThrow(
      ValidationError,
    );
    expect(() => requireNumber({ n: 10 }, "n", { max: 9 })).toThrow(
      ValidationError,
    );
    expect(requireNumber({ n: 5 }, "n", { min: 1, max: 9 })).toBe(5);
  });
});

describe("requireEnum sob entrada hostil", () => {
  const valores = ["entregue", "em_transito"] as const;

  it("aceita só os valores da lista", () => {
    expect(requireEnum({ s: "entregue" }, "s", valores)).toBe("entregue");
    for (const valor of HOSTIS) {
      expect(() => requireEnum({ s: valor as never }, "s", valores)).toThrow(
        ValidationError,
      );
    }
  });

  it("não aceita caixa diferente, mas aceita espaço em volta (requireString faz trim)", () => {
    expect(() => requireEnum({ s: "ENTREGUE" }, "s", valores)).toThrow(
      ValidationError,
    );
    // Contrato real: requireString devolve o valor sem espaços, então " entregue"
    // chega ao enum já como "entregue". Documentado aqui para não parecer bug.
    expect(requireEnum({ s: " entregue " }, "s", valores)).toBe("entregue");
  });
});

describe("optionalString", () => {
  it("devolve undefined para ausente, null e string vazia", () => {
    expect(optionalString({}, "a")).toBeUndefined();
    expect(optionalString({ a: null }, "a")).toBeUndefined();
    expect(optionalString({ a: "" }, "a")).toBeUndefined();
  });

  it("recusa qualquer não-string presente, em vez de coagir", () => {
    for (const valor of [0, 1, true, false, [], {}, 123n]) {
      expect(() => optionalString({ a: valor as never }, "a")).toThrow(
        ValidationError,
      );
    }
  });

  it("devolve a string sem espaços em volta", () => {
    expect(optionalString({ a: "  x  " }, "a")).toBe("x");
  });
});
