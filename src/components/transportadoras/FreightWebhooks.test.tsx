import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";

// freight_webhooks só aceita escrita de admin (policy ALL). Com o RLS escondendo a
// linha o PostgREST devolve sucesso com zero linhas: ligar/desligar ou remover o
// webhook parecia ter funcionado, mas nada era gravado.

const { fromMock, toastMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  toastMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fromMock },
}));
vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: toastMock }),
}));

import { FreightWebhooksTab } from "./FreightWebhooks";
import { makeQueryClient } from "@/test/renderWithQuery";
import { Provedores } from "@/test/estadosDeTela.mock";

const LINHA = {
  id: "w-1",
  endpoint_url: "https://transp.example/hook",
  event_type: "entrega.criada",
  is_active: true,
  last_called_at: null,
};

function montarBanco(escrita: { error?: unknown; count?: number | null }) {
  const eqEscrita = vi.fn(() => Promise.resolve(escrita));
  const update = vi.fn((_v: unknown, _o?: { count?: string }) => ({
    eq: eqEscrita,
  }));
  const del = vi.fn((_o?: { count?: string }) => ({ eq: eqEscrita }));
  const leitura = {
    select: vi.fn(() => leitura),
    eq: vi.fn(() => leitura),
    order: vi.fn(() => leitura),
    limit: vi.fn(() => Promise.resolve({ data: [LINHA], error: null })),
  };
  fromMock.mockReturnValue({ ...leitura, update, delete: del });
  return { update, del, eqEscrita };
}

function renderizar() {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <Provedores>
        <FreightWebhooksTab transportadoraId="t-1" />
      </Provedores>
    </QueryClientProvider>,
  );
}

describe("FreightWebhooksTab — escrita sem efeito", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("alternar com count 1 pede count exact e não mostra erro", async () => {
    const { update, eqEscrita } = montarBanco({ error: null, count: 1 });
    renderizar();

    fireEvent.click(await screen.findByRole("switch"));

    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ is_active: false }),
      { count: "exact" },
    );
    expect(eqEscrita).toHaveBeenCalledWith("id", "w-1");
    expect(toastMock).not.toHaveBeenCalled();
  });

  it("alternar com count 0 avisa falha em vez de sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    renderizar();

    fireEvent.click(await screen.findByRole("switch"));

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao alterar webhook",
          variant: "destructive",
          description: expect.stringContaining("Alterar o webhook"),
        }),
      ),
    );
  });

  it("remover com count 1 pede count exact e não mostra erro", async () => {
    const { del, eqEscrita } = montarBanco({ error: null, count: 1 });
    renderizar();

    await screen.findByText(LINHA.endpoint_url);
    fireEvent.click(
      screen
        .getAllByRole("button")
        .find((b) => b.querySelector(String.raw`svg[class*="trash"]`))!,
    );

    await waitFor(() => expect(del).toHaveBeenCalled());
    expect(del).toHaveBeenCalledWith({ count: "exact" });
    expect(eqEscrita).toHaveBeenCalledWith("id", "w-1");
    expect(toastMock).not.toHaveBeenCalled();
  });

  it("remover com count 0 avisa falha em vez de sucesso", async () => {
    montarBanco({ error: null, count: 0 });
    renderizar();

    await screen.findByText(LINHA.endpoint_url);
    fireEvent.click(
      screen
        .getAllByRole("button")
        .find((b) => b.querySelector(String.raw`svg[class*="trash"]`))!,
    );

    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao remover webhook",
          variant: "destructive",
          description: expect.stringContaining("Remover o webhook"),
        }),
      ),
    );
  });
});
