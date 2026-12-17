import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NotificacoesCustoPanel } from "./NotificacoesCustoPanel";
import type { NotificacaoCusto } from "@/hooks/logistics/useCostAlerts";

// `Badge` e `Button` sao primitivos sem Radix (div e button), entao rodam de
// verdade aqui; o painel so recebe props, nao fala com o Supabase.

const base: NotificacaoCusto = {
  id: "n-1",
  alerta_id: "a-1",
  tipo_notificacao: "exceeded",
  mensagem: "Frete SP→RJ passou do limite",
  valor_atual: 1500,
  limite: 1000,
  percentual_atingido: 150,
  lida: false,
  created_at: "2026-12-05T12:00:00.000Z",
};

describe("NotificacoesCustoPanel", () => {
  it("mostra estado vazio e esconde o botao de marcar todas", () => {
    render(
      <NotificacoesCustoPanel
        notificacoes={[]}
        onMarcarLida={vi.fn()}
        onMarcarTodas={vi.fn()}
        marcando={false}
      />,
    );

    expect(
      screen.getByText("Nenhuma notificação pendente."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /marcar todas como lidas/i }),
    ).not.toBeInTheDocument();
  });

  it("lista a notificacao com severidade, valores e percentual", () => {
    render(
      <NotificacoesCustoPanel
        notificacoes={[base]}
        onMarcarLida={vi.fn()}
        onMarcarTodas={vi.fn()}
        marcando={false}
      />,
    );

    expect(screen.getByText("Limite estourado")).toBeInTheDocument();
    expect(screen.getByText(base.mensagem)).toBeInTheDocument();
    expect(screen.getByText(/150% do limite/)).toBeInTheDocument();
  });

  it("marcar uma manda o id da notificacao", () => {
    const onMarcarLida = vi.fn();
    render(
      <NotificacoesCustoPanel
        notificacoes={[base, { ...base, id: "n-2", mensagem: "Outra" }]}
        onMarcarLida={onMarcarLida}
        onMarcarTodas={vi.fn()}
        marcando={false}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /marcar notificação como lida: outra/i,
      }),
    );

    expect(onMarcarLida).toHaveBeenCalledWith("n-2");
  });

  it("marcar todas chama o callback do pai", () => {
    const onMarcarTodas = vi.fn();
    render(
      <NotificacoesCustoPanel
        notificacoes={[base]}
        onMarcarLida={vi.fn()}
        onMarcarTodas={onMarcarTodas}
        marcando={false}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /marcar todas como lidas/i }),
    );

    expect(onMarcarTodas).toHaveBeenCalledTimes(1);
  });

  it("enquanto grava, os botoes ficam desabilitados", () => {
    render(
      <NotificacoesCustoPanel
        notificacoes={[base]}
        onMarcarLida={vi.fn()}
        onMarcarTodas={vi.fn()}
        marcando
      />,
    );

    expect(
      screen.getByRole("button", { name: /marcar todas como lidas/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /marcar notificação como lida/i }),
    ).toBeDisabled();
  });
});
