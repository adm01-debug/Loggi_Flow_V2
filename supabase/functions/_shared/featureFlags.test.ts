import { assertEquals } from "jsr:@std/assert@1";
import { isFlagDisabled, readNumericFlag } from "./featureFlags.ts";

const ROWS = [
  { key: "db_regression_alerts_enabled", is_enabled: true, metadata: {} },
  {
    key: "db_regression_threshold_pct",
    is_enabled: true,
    metadata: { threshold_pct: 55 },
  },
];

Deno.test("readNumericFlag le o numero do metadata", () => {
  assertEquals(
    readNumericFlag(ROWS, "db_regression_threshold_pct", "threshold_pct", 100),
    55,
  );
});

Deno.test("readNumericFlag aceita numero em string", () => {
  assertEquals(
    readNumericFlag([{ key: "k", metadata: { v: "42.5" } }], "k", "v", 100),
    42.5,
  );
});

Deno.test(
  "readNumericFlag cai no fallback em valor invalido, zero, negativo ou ausente",
  () => {
    assertEquals(
      readNumericFlag(ROWS, "inexistente", "threshold_pct", 100),
      100,
    );
    assertEquals(
      readNumericFlag([{ key: "k", metadata: { v: "abc" } }], "k", "v", 100),
      100,
    );
    assertEquals(
      readNumericFlag([{ key: "k", metadata: { v: 0 } }], "k", "v", 100),
      100,
    );
    assertEquals(
      readNumericFlag([{ key: "k", metadata: { v: -3 } }], "k", "v", 100),
      100,
    );
    assertEquals(readNumericFlag(null, "k", "v", 7), 7);
  },
);

Deno.test("isFlagDisabled so desliga com a flag existente em false", () => {
  assertEquals(isFlagDisabled(ROWS, "db_regression_alerts_enabled"), false);
  assertEquals(isFlagDisabled([{ key: "k", is_enabled: false }], "k"), true);
  assertEquals(isFlagDisabled(ROWS, "inexistente"), false);
  assertEquals(isFlagDisabled(null, "k"), false);
});
