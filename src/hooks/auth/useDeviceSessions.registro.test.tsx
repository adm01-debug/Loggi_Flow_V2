import { beforeEach, describe, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import { useRegistrarSessao } from "./useDeviceSessions";

// Com 2FA o servidor recusa o registro feito antes do código (aal1). O usuário
// não muda quando a sessão sobe para aal2, então o efeito precisa rodar de novo.
const estado = vi.hoisted(() => ({ inseridas: 0, token: "" }));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({
    user: { id: "u-1" },
    session: { access_token: estado.token },
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: () => {
        estado.inseridas += 1;
        return {
          select: () => ({
            single: () =>
              Promise.resolve({ data: null, error: { code: "PT403" } }),
          }),
        };
      },
    }),
  },
}));

const token = (aal: string) =>
  `x.${btoa(JSON.stringify({ session_id: "s-1", aal }))}.y`;

beforeEach(() => {
  estado.inseridas = 0;
  window.localStorage.clear();
});

describe("useRegistrarSessao", () => {
  it("tenta registrar de novo quando a sessão sobe para aal2", async () => {
    estado.token = token("aal1");
    const { rerender } = renderHookWithQuery(() => useRegistrarSessao());
    await waitFor(() => expect(estado.inseridas).toBe(1));

    estado.token = token("aal2");
    rerender();
    await waitFor(() => expect(estado.inseridas).toBe(2));
  });
});
