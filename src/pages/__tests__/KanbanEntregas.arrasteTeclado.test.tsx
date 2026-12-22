// Etapa 159 — arraste por teclado no Kanban de entregas (@dnd-kit).
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Provedores } from "@/test/estadosDeTela.mock";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { Resposta } from "@/test/estadosDeTela.mock";

const estado = vi.hoisted(() => ({
  respostas: {} as Record<string, Resposta | Resposta[]>,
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
  ConfirmProvider: ({ children }: { children: ReactNode }) => children,
}));

import KanbanEntregas from "@/pages/KanbanEntregas";

const RAIZ = process.cwd();

const UMA_ENTREGA = {
  id: "e1",
  numero_entrega: "ENT-2026-0007",
  status: "pronto_despacho",
  endereco_entrega: "Rua das Palmeiras, 55",
  previsao_entrega: null,
  valor_frete: null,
  nf_remessa: null,
  version: 1,
  created_at: "2026-01-01T00:00:00Z",
  comprovante_entrega_url: null,
  comprovante_audit_info: null,
  cliente: null,
  transportadora: null,
};

describe("KanbanEntregas: arraste por teclado (etapa 159)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(estado.respostas))
      delete estado.respostas[chave];
    (
      globalThis as unknown as { __limparFilaDuble?: () => void }
    ).__limparFilaDuble?.();
  });

  it("o cartao oferece uma alca de arraste alcancavel pelo teclado", async () => {
    estado.respostas.entregas = { data: [UMA_ENTREGA], error: null };
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <Provedores>
            <KanbanEntregas />
          </Provedores>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const alca = await screen.findByRole("button", {
      name: /arrastar entrega ENT-2026-0007/i,
    });
    expect(alca).toHaveAttribute("tabindex", "0");
    expect(alca).toHaveAttribute("aria-roledescription", "draggable");
  });

  it("o quadro usa @dnd-kit com KeyboardSensor e nao importa mais @hello-pangea/dnd", () => {
    const fonte = readFileSync(
      join(RAIZ, "src/pages/KanbanEntregas.tsx"),
      "utf8",
    );
    expect(fonte).toContain("KeyboardSensor");
    expect(fonte).toContain("@dnd-kit/core");
    expect(fonte).not.toContain("@hello-pangea/dnd");
    const pkg = JSON.parse(
      readFileSync(join(RAIZ, "package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["@hello-pangea/dnd"]).toBeUndefined();
  });
});
