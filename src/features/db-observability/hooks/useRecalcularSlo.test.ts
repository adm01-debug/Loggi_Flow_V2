import { describe, it, expect, vi, beforeEach } from "vitest";
import { recalcularSlo } from "./useRecalcularSlo";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

beforeEach(() => rpc.mockReset());

describe("recalcularSlo", () => {
  it("chama a função com o dia e devolve a linha gravada", async () => {
    rpc.mockResolvedValue({
      data: { day: "2026-12-05", overall_slo_pct: "100.00" },
      error: null,
    });
    const r = await recalcularSlo("2026-12-05");
    expect(rpc).toHaveBeenCalledWith("compute_db_slo_for", {
      p_day: "2026-12-05",
    });
    expect(r?.overall_slo_pct).toBe("100.00");
  });

  it("dia sem amostras (NULL) vira null, não erro", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await recalcularSlo("2020-01-01")).toBeNull();
  });

  it("linha vazia também é tratada como sem amostras", async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    expect(await recalcularSlo("2020-01-01")).toBeNull();
  });

  it("access denied chega como erro, nunca como sucesso", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: new Error("access denied: admin role required"),
    });
    await expect(recalcularSlo("2026-12-05")).rejects.toThrow("access denied");
  });
});
