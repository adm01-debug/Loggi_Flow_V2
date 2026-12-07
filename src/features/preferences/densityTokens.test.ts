import { describe, expect, it } from "vitest";
import { densityCssVars, densityTokens } from "./densityTokens";

describe("densityTokens", () => {
  it("compacta aperta o padding e diminui a fonte", () => {
    expect(densityTokens("compact")).toEqual({
      padding: "0.5rem",
      fontSize: "0.8125rem",
      navItemPadding: "0.25rem",
      shellPaddingX: "0.75rem",
    });
  });

  it("confortavel folga o padding e aumenta a fonte", () => {
    expect(densityTokens("comfortable")).toEqual({
      padding: "1.5rem",
      fontSize: "0.9375rem",
      navItemPadding: "0.75rem",
      shellPaddingX: "1.5rem",
    });
  });

  it("padrao e valor desconhecido caem no standard", () => {
    const standard = {
      padding: "1rem",
      fontSize: "0.875rem",
      navItemPadding: "0.5rem",
      shellPaddingX: "1rem",
    };
    expect(densityTokens("standard")).toEqual(standard);
    expect(densityTokens(undefined)).toEqual(standard);
    expect(densityTokens("qualquer-coisa")).toEqual(standard);
  });
});

describe("densityCssVars", () => {
  it("escreve as 5 variaveis que o CSS realmente le", () => {
    expect(densityCssVars("compact")).toEqual({
      "--ui-padding": "0.5rem",
      "--table-padding": "0.5rem",
      "--density-font-size": "0.8125rem",
      "--density-nav-item-padding": "0.25rem",
      "--density-shell-padding-x": "0.75rem",
    });
  });

  it("padding de --ui-padding e --table-padding e sempre o mesmo", () => {
    for (const d of ["compact", "standard", "comfortable"]) {
      const vars = densityCssVars(d);
      expect(vars["--ui-padding"]).toBe(vars["--table-padding"]);
    }
  });
});
