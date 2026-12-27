/**
 * KPICard: os quatro indicadores do início (Pendentes, Em Trânsito,
 * Finalizadas, Problemas). O que estes casos protegem (E005):
 *  - o cartão nasce reto: sem rotateX/rotateY no style (antes nascia girado
 *    5° e -5° e cortava o número);
 *  - a etiqueta decorativa "Nexus_Protocol_*" não volta a cobrir o ícone;
 *  - o número não usa itálico (o último dígito perdia a borda direita);
 *  - a meta "Objetivo: N" não quebra no meio e a linha dela pode quebrar
 *    (no celular "OBJETIVO: 100" passava da borda do cartão).
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Clock } from "lucide-react";
import { KPICard } from "./KPICard";

function renderCartao() {
  return render(
    <KPICard
      title="Pendentes"
      value={52}
      icon={Clock}
      trend="neutral"
      status="warning"
      target={100}
    />,
  );
}

describe("KPICard", () => {
  it("nasce reto, sem rotação 3D no style do cartão", () => {
    const { container } = renderCartao();
    const cartao = container.firstElementChild as HTMLElement;
    expect(cartao.getAttribute("style") ?? "").not.toMatch(
      /rotate|perspective/,
    );
  });

  it("não mostra a etiqueta decorativa Nexus_Protocol", () => {
    const { container } = renderCartao();
    expect(container.textContent).not.toMatch(/Nexus_Protocol/);
  });

  it("mostra o número sem itálico", () => {
    const { container } = renderCartao();
    const numero = container.querySelector("span.tabular-nums.font-display");
    expect(numero).not.toBeNull();
    expect(numero).toHaveClass("text-foreground");
    expect(numero).not.toHaveClass("italic");
  });

  it("mostra a meta inteira, sem caixa alta, e deixa a linha quebrar", () => {
    renderCartao();
    const meta = screen.getByText("Objetivo: 100");
    expect(meta).toHaveClass("whitespace-nowrap");
    expect(meta).not.toHaveClass("uppercase");
    expect(meta).not.toHaveClass("tracking-widest");
    expect(meta.parentElement).toHaveClass("flex-wrap", "gap-2");
  });
});
