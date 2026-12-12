import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConciliacaoList } from "./ConciliacaoList";
import type { Conciliacao } from "@/hooks";

const base = {
  tipo: "faturas_entregas" as const,
  descricao: null,
  periodo_inicio: null,
  periodo_fim: null,
  total_itens_conciliados: 0,
  valor_total_importado: 0,
  valor_total_sistema: 0,
  diferenca_total: 0,
  created_by: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

const rascunho: Conciliacao = {
  ...base,
  id: "c-1",
  nome: "Marco parcial",
  status: "rascunho",
  total_itens_importados: 0,
  total_divergencias: 0,
};

const concluida: Conciliacao = {
  ...base,
  id: "c-2",
  nome: "Fevereiro fechada",
  status: "concluida",
  total_itens_importados: 40,
  total_divergencias: 0,
};

function renderLista(onRetomar = vi.fn()) {
  render(
    <ConciliacaoList
      conciliacoes={[rascunho, concluida]}
      isLoading={false}
      selectedId={undefined}
      onSelect={vi.fn()}
      onRetomar={onRetomar}
    />,
  );
  return onRetomar;
}

describe("ConciliacaoList - etapa 105 (retomada)", () => {
  it("oferece retomada so para quem esta em rascunho ou andamento", () => {
    renderLista();
    expect(screen.getAllByRole("button", { name: /retomar/i })).toHaveLength(1);
    expect(screen.getByText("Rascunho")).toBeTruthy();
  });

  it("retomar chama onRetomar com a conciliacao certa", async () => {
    const onRetomar = renderLista();
    await userEvent.click(screen.getByRole("button", { name: /retomar/i }));
    expect(onRetomar).toHaveBeenCalledWith(rascunho);
  });

  it("com itens importados o rotulo diz que continua de onde parou", () => {
    render(
      <ConciliacaoList
        conciliacoes={[{ ...rascunho, total_itens_importados: 12 }]}
        isLoading={false}
        selectedId={undefined}
        onSelect={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: /retomar de onde parou/i }),
    ).toBeTruthy();
  });
});