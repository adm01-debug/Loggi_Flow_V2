import { describe, expect, it } from "vitest";
import { ehCritica, MARCA_CRITICA } from "./criticidade";

describe("ocorrência crítica", () => {
  it("reconhece a marca gravada pelo gateway", () => {
    expect(ehCritica(`${MARCA_CRITICA} · contatar transportadora`)).toBe(
      true,
    );
  });

  it("não trata ação comum de triagem como crítica", () => {
    expect(ehCritica("Reagendar entrega com o cliente")).toBe(false);
    expect(ehCritica("")).toBe(false);
    expect(ehCritica(null)).toBe(false);
    expect(ehCritica(undefined)).toBe(false);
  });
});
