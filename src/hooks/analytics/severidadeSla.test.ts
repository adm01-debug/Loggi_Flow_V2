import { describe, expect, it } from "vitest";
import { severidadeSla } from "./useDashboardMetrics";

describe("severidadeSla", () => {
  it("traduz o vocabulário do banco para o do painel", () => {
    expect(severidadeSla("critical")).toBe("error");
    expect(severidadeSla("warning")).toBe("warning");
    expect(severidadeSla("info")).toBe("info");
  });

  it("aceita o vocabulário do painel sem trocar", () => {
    expect(severidadeSla("error")).toBe("error");
  });

  it("default é info (nunca herda cor de erro sem motivo)", () => {
    expect(severidadeSla(null)).toBe("info");
    expect(severidadeSla("desconhecido")).toBe("info");
  });
});
