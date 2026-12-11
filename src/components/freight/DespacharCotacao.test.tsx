import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";

const entregas = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    numero_entrega: "ENT-2026-0001",
    endereco_entrega: "Rua A, 10 - Sao Paulo/SP",
    status: "cotacao_frete",
  },
];

const confirmar = { mutate: vi.fn(), isPending: false };
const refetch = vi.fn();

vi.mock("@/hooks/logistics/useDespacharCotacao", () => ({
  useDespacharCotacao: () => ({
    entregas,
    isLoading: false,
    isError: false,
    refetch,
    confirmar,
  }),
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
  }) => (
    <select
      aria-label="entrega-despacho"
      value={value ?? ""}
      onChange={(e) => onValueChange?.(e.target.value)}
    >
      <option value="">Selecione a entrega</option>
      {entregas.map((e) => (
        <option key={e.id} value={e.id}>
          {e.numero_entrega}
        </option>
      ))}
    </select>
  ),
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  SelectItem: () => null,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

import { DespacharCotacao } from "@/components/freight/DespacharCotacao";

const resultado = {
  transportadora_id: "22222222-2222-2222-2222-222222222222",
  transportadora_nome: "Rodonaves",
  score_performance: 90,
  valor_total: 250.5,
  preco_por_kg: 5,
  taxa_fixa: 50,
  prazo_dias: 3,
  regiao_destino: "SP",
  melhor_preco: true,
  melhor_prazo: true,
  melhor_custo_beneficio: true,
};

describe("DespacharCotacao", () => {
  it("grava a cotacao escolhida na entrega selecionada", () => {
    confirmar.mutate.mockClear();
    const onConcluir = vi.fn();
    render(
      <DespacharCotacao
        result={resultado}
        destino="SP"
        pesoKg={40}
        volumes={2}
        onVoltar={() => {}}
        onConcluir={onConcluir}
      />,
    );

    // Sem entrega escolhida o botao nao pode gravar nada.
    expect(
      screen.getByRole("button", { name: /confirmar despacho/i }),
    ).toBeDisabled();

    fireEvent.change(screen.getByLabelText("entrega-despacho"), {
      target: { value: entregas[0].id },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /confirmar despacho/i }),
    );

    expect(confirmar.mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        entrega_id: entregas[0].id,
        transportadora_id: resultado.transportadora_id,
        valor: resultado.valor_total,
        prazo_dias: resultado.prazo_dias,
      }),
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );

    // O fluxo so reinicia depois que o servidor confirmou a gravacao.
    const opcoes = confirmar.mutate.mock.calls[0][1] as {
      onSuccess: (cotacaoId: string) => void;
    };
    expect(onConcluir).not.toHaveBeenCalled();
    opcoes.onSuccess("33333333-3333-3333-3333-333333333333");
    // Etapa 098: a conclusao recebe o que foi criado, para montar a tela final.
    expect(onConcluir).toHaveBeenCalledWith(
      expect.objectContaining({
        cotacaoId: "33333333-3333-3333-3333-333333333333",
        entregaId: entregas[0].id,
        entregaNumero: entregas[0].numero_entrega,
        transportadoraNome: resultado.transportadora_nome,
        valorTotal: resultado.valor_total,
      }),
    );
  });

  it("volta aos resultados sem gravar nada", () => {
    confirmar.mutate.mockClear();
    const onVoltar = vi.fn();
    render(
      <DespacharCotacao
        result={resultado}
        onVoltar={onVoltar}
        onConcluir={() => {}}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /voltar aos resultados/i }),
    );
    expect(onVoltar).toHaveBeenCalled();
    expect(confirmar.mutate).not.toHaveBeenCalled();
  });
});
