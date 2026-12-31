import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CorridasAprovacao from "../CorridasAprovacao";

// E284: a corrida acima do teto ficava presa porque nao havia como liberar.
// Aqui provamos que a tela manda o motivo e o teto para a RPC do banco, e que
// recusar chama a RPC de recusa — quem decide o papel e o banco, nao a tela.

const mocks = vi.hoisted(() => ({
  aprovar: vi.fn().mockResolvedValue("evento-1"),
  recusar: vi.fn().mockResolvedValue("recusada"),
  fila: [
    {
      id: "linha-1",
      loggi_corrida_id: "11111111-1111-1111-1111-111111111111",
      tipo: "entrega",
      solicitada_em: "2026-12-29T12:00:00Z",
      valor_maximo: 150,
      valor_declarado: null,
      paradas: [],
      loggi_entrega_id: null,
      loggi_coleta_id: null,
    },
  ],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true, roles: ["admin"] }),
}));

vi.mock("@/hooks/useCorridasAprovacao", () => ({
  useCorridasAguardandoAprovacao: () => ({
    data: mocks.fila,
    isLoading: false,
    error: null,
  }),
  useAprovarCorrida: () => ({
    mutateAsync: mocks.aprovar,
    isPending: false,
  }),
  useRecusarCorrida: () => ({
    mutateAsync: mocks.recusar,
    isPending: false,
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

describe("CorridasAprovacao", () => {
  it("mostra a corrida barrada e nao deixa decidir sem motivo", async () => {
    render(<CorridasAprovacao />);
    expect(
      screen.getByText(/Corridas aguardando aprovação/i),
    ).toBeInTheDocument();
    expect(screen.getByText("entrega")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    const confirmar = await screen.findByRole("button", {
      name: "Aprovar e enviar",
    });
    expect(confirmar).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "urgência aprovada pelo dono" },
    });
    expect(confirmar).toBeEnabled();
  });

  it("aprovar manda teto e motivo para o banco", async () => {
    render(<CorridasAprovacao />);
    fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    fireEvent.change(screen.getByLabelText("Teto aprovado (R$)"), {
      target: { value: "200" },
    });
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "urgência aprovada pelo dono" },
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "Aprovar e enviar" }),
    );

    await waitFor(() =>
      expect(mocks.aprovar).toHaveBeenCalledWith({
        loggi_corrida_id: "11111111-1111-1111-1111-111111111111",
        valor_maximo: 200,
        motivo: "urgência aprovada pelo dono",
      }),
    );
  });

  it("recusar chama a RPC de recusa com o motivo", async () => {
    render(<CorridasAprovacao />);
    fireEvent.click(screen.getByRole("button", { name: "Recusar" }));
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "valor acima do combinado" },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Recusar" }));

    await waitFor(() =>
      expect(mocks.recusar).toHaveBeenCalledWith({
        loggi_corrida_id: "11111111-1111-1111-1111-111111111111",
        motivo: "valor acima do combinado",
      }),
    );
  });
});
