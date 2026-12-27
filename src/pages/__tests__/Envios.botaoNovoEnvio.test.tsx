// E009 — o botão "Novo envio" usa a variante padrão do Button, sem cor forçada.
import { describe, expect, it, vi } from "vitest";
import { Provedores } from "@/test/estadosDeTela.mock";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {
    entregas: { data: [], error: null },
    clientes: { data: [], error: null },
    transportadoras: { data: [], error: null },
  } as Record<string, Resposta | Resposta[]>,
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  return {
    supabase: dubleDoSupabase(
      (estado as { respostas: Record<string, Resposta | Resposta[]> })
        .respostas,
    ),
  };
});

const TIPO_CONFIG = vi.hoisted(() => ({
  danger: { icon: () => null },
  warning: { icon: () => null },
  info: { icon: () => null },
  success: { icon: () => null },
  critical: { icon: () => null },
}));

vi.mock("@/components/common/ConfirmProvider", () => ({
  useConfirm: () => vi.fn(),
  typeConfig: TIPO_CONFIG,
  ConfirmProvider: ({ children }: { children: React.ReactNode }) => children,
}));

import Envios from "@/pages/Envios";

describe("Envios: botão Novo envio (E009)", () => {
  it("usa a variante padrão: gradiente primário e texto primary-foreground", () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <Provedores>
            <Envios />
          </Provedores>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const botao = screen.getByRole("button", { name: "Novo envio" });
    const classes = botao.className.split(/\s+/);
    expect(classes).toContain("bg-gradient-to-br");
    expect(classes).toContain("text-primary-foreground");
    expect(classes).toContain("h-12");
    for (const forcada of [
      "text-black",
      "bg-primary",
      "h-14",
      "rounded-2xl",
      "uppercase",
    ]) {
      expect(classes).not.toContain(forcada);
    }
  });
});
