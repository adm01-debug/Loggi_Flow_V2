import { describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return { supabase: dubleDoSupabase(estado.respostas) };
});
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

import { useUnifiedTracking } from "./useUnifiedTracking";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return renderHook(() => useUnifiedTracking(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useUnifiedTracking: semDados", () => {
  it("é verdadeiro quando só as coletas falham na primeira carga", async () => {
    estado.respostas.entregas = { data: [], error: null };
    estado.respostas.coletas = { data: null, error: { message: "falhou" } };
    const { result } = montar();
    await waitFor(() => expect(result.current.semDados).toBe(true));
  });

  it("é falso quando as duas consultas respondem", async () => {
    estado.respostas.entregas = { data: [], error: null };
    estado.respostas.coletas = { data: [], error: null };
    const { result } = montar();
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.semDados).toBe(false);
  });
});
