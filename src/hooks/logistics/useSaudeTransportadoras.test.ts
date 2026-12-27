import { describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

import { renderHookWithQuery } from "@/test/renderWithQuery";

/** Repete o contrato da edge `carrier-gateway`: o catalogo so sai em GET. */
const { invoke } = vi.hoisted(() => ({
  invoke: vi.fn(async (_nome: string, opcoes?: { method?: string }) =>
    opcoes?.method === "GET"
      ? {
          data: {
            ok: true,
            carriers: [{ slug: "rodonaves", operations: [] }],
          },
          error: null,
        }
      : { data: null, error: new Error("carrier ausente") },
  ),
}));

vi.mock("@/integrations/supabase/client", () => {
  const consulta = {
    select: () => consulta,
    is: () => consulta,
    order: () => Promise.resolve({ data: [], error: null }),
  };
  return { supabase: { functions: { invoke }, from: () => consulta } };
});
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ session: { access_token: "t" } }),
}));

import { useSaudeTransportadoras } from "./useSaudeTransportadoras";

describe("useSaudeTransportadoras - catalogo", () => {
  it("pede o catalogo ao gateway com GET", async () => {
    const { result } = renderHookWithQuery(() => useSaudeTransportadoras());

    await waitFor(() => expect(result.current.catalogo).toHaveLength(1));
    expect(invoke).toHaveBeenCalledWith("carrier-gateway", { method: "GET" });
  });
});
