import { describe, expect, it } from "vitest";
import { isFlagDisabled, readNumericFlag } from "./featureFlagValue";

const rows = [
  { key: "db_regression_alerts_enabled", is_enabled: true, metadata: {} },
  {
    key: "db_regression_threshold_pct",
    is_enabled: true,
    metadata: { threshold_pct: 55 },
  },
];

describe("readNumericFlag", () => {
  it("lê o número do metadata", () => {
    expect(
      readNumericFlag(
        rows,
        "db_regression_threshold_pct",
        "threshold_pct",
        100,
      ),
    ).toBe(55);
  });

  it("aceita número em string", () => {
    const r = [{ key: "k", metadata: { v: "42.5" } }];
    expect(readNumericFlag(r, "k", "v", 100)).toBe(42.5);
  });

  it("cai no fallback quando a flag não existe", () => {
    expect(readNumericFlag(rows, "inexistente", "threshold_pct", 100)).toBe(
      100,
    );
  });

  it("cai no fallback com metadata vazio, valor inválido, zero ou negativo", () => {
    expect(
      readNumericFlag(
        rows,
        "db_regression_alerts_enabled",
        "threshold_pct",
        100,
      ),
    ).toBe(100);
    expect(
      readNumericFlag([{ key: "k", metadata: { v: "abc" } }], "k", "v", 100),
    ).toBe(100);
    expect(
      readNumericFlag([{ key: "k", metadata: { v: 0 } }], "k", "v", 100),
    ).toBe(100);
    expect(
      readNumericFlag([{ key: "k", metadata: { v: -3 } }], "k", "v", 100),
    ).toBe(100);
    expect(
      readNumericFlag([{ key: "k", metadata: { v: Infinity } }], "k", "v", 100),
    ).toBe(100);
  });

  it("cai no fallback com lista nula", () => {
    expect(readNumericFlag(null, "k", "v", 7)).toBe(7);
  });
});

describe("isFlagDisabled", () => {
  it("só desliga quando a flag existe e está false", () => {
    expect(isFlagDisabled(rows, "db_regression_alerts_enabled")).toBe(false);
    expect(isFlagDisabled([{ key: "k", is_enabled: false }], "k")).toBe(true);
    expect(isFlagDisabled(rows, "inexistente")).toBe(false);
    expect(isFlagDisabled(null, "k")).toBe(false);
  });
});
