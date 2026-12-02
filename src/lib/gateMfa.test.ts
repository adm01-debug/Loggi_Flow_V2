import { describe, expect, it } from "vitest";
import { decidirGateMfa, decidirPorFatores } from "@/lib/gateMfa";

// Ficha 07-01: o 2FA era decorativo — nada consultava o nível da sessão depois
// do login, e falha na consulta era tratada como "conta sem 2FA".
describe("decidirGateMfa", () => {
  it("exige o segundo fator quando a conta tem fator e a sessão está em aal1", () => {
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: "aal2" })).toBe(
      "exigir_segundo_fator",
    );
  });

  it("libera quando a sessão já está em aal2", () => {
    expect(decidirGateMfa({ currentLevel: "aal2", nextLevel: "aal2" })).toBe(
      "liberado",
    );
  });

  it("libera conta sem 2FA configurado (nextLevel aal1)", () => {
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: "aal1" })).toBe(
      "liberado",
    );
  });

  it("não libera nem tranca quando a consulta falhou", () => {
    expect(
      decidirGateMfa({
        currentLevel: "aal1",
        nextLevel: "aal2",
        erro: new Error("rede"),
      }),
    ).toBe("indeterminado");
    expect(decidirGateMfa({ currentLevel: null, nextLevel: null })).toBe(
      "indeterminado",
    );
    expect(decidirGateMfa({ currentLevel: "aal1", nextLevel: undefined })).toBe(
      "indeterminado",
    );
  });

  it("erro tem precedência sobre níveis que pareceriam liberados", () => {
    // Senão um erro com corpo parcial viraria "liberado" — a saída silenciosa.
    expect(
      decidirGateMfa({
        currentLevel: "aal2",
        nextLevel: "aal2",
        erro: { message: "x" },
      }),
    ).toBe("indeterminado");
  });
});

describe("decidirPorFatores (desempate quando o nível não respondeu)", () => {
  it("exige o segundo fator se a conta tem fator verificado", () => {
    expect(decidirPorFatores({ temFatorVerificado: true })).toBe(
      "exigir_segundo_fator",
    );
  });

  it("libera se a conta não tem fator verificado", () => {
    expect(decidirPorFatores({ temFatorVerificado: false })).toBe("liberado");
  });

  it("segue indeterminado quando nem a lista de fatores respondeu", () => {
    expect(decidirPorFatores({ temFatorVerificado: null })).toBe(
      "indeterminado",
    );
    expect(
      decidirPorFatores({ temFatorVerificado: false, erro: new Error("x") }),
    ).toBe("indeterminado");
  });
});
