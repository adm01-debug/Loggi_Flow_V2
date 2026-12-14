import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useBiometricAnomalies } from "./useBiometricAnomalies";

const m = vi.hoisted(() => ({ limit: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ limit: m.limit }) }),
    }),
  },
}));

const leitura = (
  id: string,
  vehicle_id: string,
  heart_rate: number,
  timestamp: string,
) => ({
  id,
  vehicle_id,
  heart_rate,
  timestamp,
  severity: "warning",
  cause: null,
  suggested_action: null,
});

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useBiometricAnomalies(), { wrapper });
}

describe("useBiometricAnomalies", () => {
  beforeEach(() => {
    m.limit.mockReset();
  });

  it("monta a serie de batimentos de cada veiculo em ordem cronologica", async () => {
    m.limit.mockResolvedValue({
      data: [
        leitura("c", "ABC1D23", 120, "2026-12-14T12:00:00Z"),
        leitura("b", "ABC1D23", 110, "2026-12-14T11:55:00Z"),
        leitura("a", "ABC1D23", 100, "2026-12-14T11:50:00Z"),
      ],
      error: null,
    });

    const { result } = montar();
    await waitFor(() => expect(result.current.data).toHaveLength(3));

    expect(result.current.data?.[0].telemetry?.map((p) => p.bpm)).toEqual([
      100, 110, 120,
    ]);
  });

  it("nao inventa serie quando o veiculo tem uma leitura so", async () => {
    m.limit.mockResolvedValue({
      data: [leitura("a", "ABC1D23", 132, "2026-12-14T11:50:00Z")],
      error: null,
    });

    const { result } = montar();
    await waitFor(() => expect(result.current.data).toHaveLength(1));

    expect(result.current.data?.[0].telemetry).toBeUndefined();
  });
});
