import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AvisosEnviadosPanel } from "./AvisosEnviadosPanel";

const mock = vi.hoisted(() => ({
  resposta: { data: [] as unknown[], error: null as Error | null },
  eq: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const consulta = {
        select: () => consulta,
        order: () => consulta,
        limit: () => consulta,
        eq: (...args: unknown[]) => {
          mock.eq(...args);
          return consulta;
        },
        then: (resolver: (valor: unknown) => unknown) =>
          resolver(mock.resposta),
      };
      return consulta;
    },
  },
}));

const aviso = {
  id: "1",
  canal: "whatsapp",
  gatilho: "marco-saiu_entrega",
  destinatario: "5511999998888",
  destinatario_tipo: "cliente",
  status: "falhou",
  erro: "sem sessão",
  created_at: "2026-12-26T03:00:00Z",
  entregas: { numero_entrega: "E-10", nf_remessa: null },
};

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AvisosEnviadosPanel />
    </QueryClientProvider>,
  );
}

describe("AvisosEnviadosPanel", () => {
  beforeEach(() => {
    mock.resposta = { data: [aviso], error: null };
    mock.eq.mockClear();
  });

  it("mostra o aviso sem expor o telefone", async () => {
    montar();
    expect(await screen.findByText("Entrega E-10")).toBeInTheDocument();
    expect(screen.getByText("WhatsApp para cliente")).toBeInTheDocument();
    expect(screen.queryByText(/5511999998888/)).not.toBeInTheDocument();
    expect(screen.getByText(/sem sessão/)).toBeInTheDocument();
  });

  it("filtra por falha no banco", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Com falha" }));
    await waitFor(() =>
      expect(mock.eq).toHaveBeenCalledWith("status", "falhou"),
    );
  });

  it("estado vazio", async () => {
    mock.resposta = { data: [], error: null };
    montar();
    expect(
      await screen.findByText("Nenhum aviso registrado."),
    ).toBeInTheDocument();
  });

  it("estado de erro", async () => {
    mock.resposta = { data: [], error: new Error("sem acesso") };
    montar();
    expect(await screen.findByText("sem acesso")).toBeInTheDocument();
  });
});
