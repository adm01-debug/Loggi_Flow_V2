import { describe, expect, it } from "vitest";
import {
  MENSAGEM_CIRCUITO_ABERTO,
  assertCircuitoFechado,
} from "@/lib/circuitoAberto";

// Ficha 07-10: as edges devolvem `{ circuitOpen: true }` com status 200, então
// `invoke` não devolve `error` e o hook seguia como se fosse sucesso.
describe("assertCircuitoFechado", () => {
  it("lança quando a edge sinalizou circuito aberto", () => {
    expect(() =>
      assertCircuitoFechado({ circuitOpen: true }, "Lalamove"),
    ).toThrow(/Lalamove temporariamente indisponível/);
  });

  it("a mensagem diz o que o usuário deve fazer", () => {
    expect(MENSAGEM_CIRCUITO_ABERTO).toContain(
      "Tente de novo em alguns minutos",
    );
  });

  it("não lança em resposta normal", () => {
    expect(() => assertCircuitoFechado({ data: [1, 2] }, "X")).not.toThrow();
    expect(() =>
      assertCircuitoFechado({ circuitOpen: false }, "X"),
    ).not.toThrow();
  });

  it("não lança com null, undefined ou tipo primitivo", () => {
    expect(() => assertCircuitoFechado(null, "X")).not.toThrow();
    expect(() => assertCircuitoFechado(undefined, "X")).not.toThrow();
    expect(() => assertCircuitoFechado("circuitOpen", "X")).not.toThrow();
  });
});
