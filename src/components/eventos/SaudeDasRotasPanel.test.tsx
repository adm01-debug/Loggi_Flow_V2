import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SaudeDasRotasPanel } from "./SaudeDasRotasPanel";

const mock = vi.hoisted(() => ({
  estado: {
    data: [] as unknown[],
    isLoading: false,
    error: null as Error | null,
  },
  mutate: vi.fn(),
}));

vi.mock("@/hooks/system/useBarramentoEventos", () => ({
  useSaudeDasRotas: () => ({ ...mock.estado, refetch: vi.fn() }),
  useAcaoDoBarramento: () => ({ mutate: mock.mutate, isPending: false }),
}));

const rota = {
  destino: "estoki.inbox",
  ativo: true,
  situacao: "sem_teste",
  ultimo_teste_em: null,
  ultimo_teste_erro: null,
  ultima_entrega_real_em: null,
};

describe("SaudeDasRotasPanel", () => {
  beforeEach(() => {
    mock.estado = { data: [rota], isLoading: false, error: null };
    mock.mutate.mockClear();
  });

  it("mostra a rota nunca testada e dispara o teste", () => {
    render(<SaudeDasRotasPanel />);
    expect(screen.getByText("Nunca testada")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Testar rota estoki.inbox" }),
    );
    expect(mock.mutate).toHaveBeenCalledWith({
      acao: "testar_rota",
      destino: "estoki.inbox",
    });
  });

  it("destino desligado não recebe teste", () => {
    mock.estado.data = [{ ...rota, ativo: false, situacao: "desligado" }];
    render(<SaudeDasRotasPanel />);
    expect(screen.getByRole("button", { name: /Testar rota/ })).toBeDisabled();
  });

  it("estado de erro", () => {
    mock.estado = {
      data: undefined as never,
      isLoading: false,
      error: new Error("sem acesso"),
    };
    render(<SaudeDasRotasPanel />);
    expect(screen.getByText("sem acesso")).toBeInTheDocument();
  });
});
