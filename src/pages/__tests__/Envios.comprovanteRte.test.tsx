// A ficha do envio entrega o comprovante que a RTE devolve em `image`.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { Provedores } from "@/test/estadosDeTela.mock";
import { makeQueryClient } from "@/test/renderWithQuery";

const rte = vi.hoisted(() => ({ deliveryProof: undefined as unknown }));

vi.mock("@/hooks/logistics/useRodonavesTracking", () => ({
  useRodonavesTracking: () => ({ deliveryProof: rte.deliveryProof }),
}));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" }, profile: null, loading: false }),
}));
vi.mock("@/integrations/supabase/client", async () => {
  const { dubleDoSupabase } = await import("@/test/estadosDeTela.mock");
  const entrega = {
    id: "e1",
    numero_entrega: "ENT-2026-0001",
    endereco_entrega: "Rua das Flores, 10",
    status: "entregue",
    nf_remessa: "123",
    created_at: "2026-01-01T00:00:00Z",
    cliente: null,
    transportadora: { id: "t1", nome_fantasia: "Rodonaves" },
  };
  return {
    supabase: dubleDoSupabase({
      entregas: { data: [entrega], error: null },
      clientes: { data: [], error: null },
      transportadoras: { data: [], error: null },
    }),
  };
});
vi.mock("@/components/common/ConfirmProvider", () => {
  const tipo = { icon: () => null };
  return {
    useConfirm: () => vi.fn(),
    typeConfig: {
      danger: tipo,
      warning: tipo,
      info: tipo,
      success: tipo,
      critical: tipo,
    },
  };
});

import Envios from "@/pages/Envios";

function abrirFicha(data: unknown) {
  rte.deliveryProof = { success: true, data };
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={["/envios/e1"]}>
        <Provedores>
          <Routes>
            <Route path="/envios/:id" element={<Envios />} />
          </Routes>
        </Provedores>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Envios: comprovante RTE na ficha", () => {
  it("oferece o download da imagem devolvida em `image`", async () => {
    abrirFicha({ image: "QUJD", message: null });

    const link = await screen.findByRole("link", {
      name: "Baixar comprovante",
    });
    expect(link.getAttribute("href")).toBe("data:image/jpeg;base64,QUJD");
  });

  it("sem imagem mostra a mensagem da RTE, e nao 'disponivel'", async () => {
    abrirFicha({ image: null, message: "comprovante ainda nao digitalizado" });

    expect(
      await screen.findByText("comprovante ainda nao digitalizado"),
    ).toBeTruthy();
    expect(screen.queryByText("Comprovante disponível")).toBeNull();
  });
});
