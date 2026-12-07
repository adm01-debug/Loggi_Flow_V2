import { describe, expect, it } from "vitest";
import { recentPagesStorageKey } from "./recentPagesStorage";

describe("recentPagesStorageKey (etapa 050)", () => {
  it("separa o historico por usuario", () => {
    expect(recentPagesStorageKey("u-1")).toBe("recent-pages:u-1");
    expect(recentPagesStorageKey("u-2")).toBe("recent-pages:u-2");
  });

  it("sem usuario usa a chave legada", () => {
    expect(recentPagesStorageKey(undefined)).toBe("recent-pages");
    expect(recentPagesStorageKey(null)).toBe("recent-pages");
  });
});
