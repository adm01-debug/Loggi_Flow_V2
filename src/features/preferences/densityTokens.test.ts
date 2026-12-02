import { describe, expect, it } from "vitest";
import { densityCssVars, densityTokens } from "./densityTokens";

describe("densityTokens", () => {
  it("compacta aperta o padding e diminui a fonte", () => {
    expect(densityTokens("compact")).toEqual({
      padding: "0.5rem",
      fontSize: "0.8125rem",
    });
  });

  it("confortavel folga o padding e aumenta a fonte", () => {
    expect(densityTokens("comfortable")).toEqual({
      padding: "1.5rem",
      fontSize: "0.9375rem",
    });
  });

  it("padrao e valor desconhecido caem no standard", () => {
    expect(densityTokens("standard")).toEqual({
      padding: "1rem",
      fontSize: "0.875rem",
    });
    expect(densityTokens(undefined)).toEqual({
      padding: "1rem",
      fontSize: "0.875rem",
    });
    expect(densityTokens("qualquer-coisa")).toEqual({
      padding: "1rem",
      fontSize: "0.875rem",
    });
  });
});

describe("densityCssVars", () => {
  it("escreve as 3 variaveis que o CSS realmente le", () => {
    expect(densityCssVars("compact")).toEqual({
      "--ui-padding": "0.5rem",
      "--table-padding": "0.5rem",
      "--density-font-size": "0.8125rem",
    });
  });

  it("padding de --ui-padding e --table-padding e sempre o mesmo", () => {
    for (const d of ["compact", "standard", "comfortable"]) {
      const vars = densityCssVars(d);
      expect(vars["--ui-padding"]).toBe(vars["--table-padding"]);
    }
  });
});
