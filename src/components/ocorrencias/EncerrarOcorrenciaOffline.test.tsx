import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { rpc, sucesso, falha } = vi.hoisted(() => ({
  rpc: vi.fn(),
  sucesso: vi.fn(),
  falha: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
vi.mock("sonner", () => ({ toast: { success: sucesso, error: falha } }));

import { EncerrarOcorrenciaDialog } from "./EncerrarOcorrenciaDialog";
import { lerFila } from "@/lib/filaPendencias";

const SOLUCAO = "Reenvio feito, cliente avisado.";

function encerrar() {
  const onEncerrada = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EncerrarOcorrenciaDialog
        ocorrencia={{ id: "o-1", tipo_ocorrencia: "avaria" }}
        onClose={vi.fn()}
        onEncerrada={onEncerrada}
      />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Solução aplicada"), {
    target: { value: SOLUCAO },
  });
  fireEvent.click(screen.getByRole("button", { name: "Encerrar" }));
  return onEncerrada;
}

describe("encerrar ocorrência com e sem internet", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    rpc.mockResolvedValue({ error: null });
  });
  afterEach(() => vi.restoreAllMocks());

  it("sem internet: guarda a resolução com a solução na fila e não chama o servidor", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const onEncerrada = encerrar();
    await waitFor(() => expect(onEncerrada).toHaveBeenCalledWith("o-1"));
    expect(rpc).not.toHaveBeenCalled();
    expect(lerFila()).toEqual([
      expect.objectContaining({
        type: "update",
        entity: "ocorrencias",
        data: expect.objectContaining({
          id: "o-1",
          resolvida: true,
          acao_tomada: SOLUCAO,
        }),
      }),
    ]);
    expect(sucesso).toHaveBeenCalledWith(
      expect.stringContaining("salva no aparelho"),
    );
  });

  it("com internet: encerra pelo banco e não usa a fila", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const onEncerrada = encerrar();
    await waitFor(() => expect(onEncerrada).toHaveBeenCalledWith("o-1"));
    expect(rpc).toHaveBeenCalledWith("ocorrencia_encerrar", {
      p_ocorrencia_id: "o-1",
      p_solucao: SOLUCAO,
    });
    expect(lerFila()).toEqual([]);
  });
});
