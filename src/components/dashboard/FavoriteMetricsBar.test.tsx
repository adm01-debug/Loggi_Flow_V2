// Reordenar as metricas fixadas: arraste (mouse e toque) e botoes antes/depois.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/hooks/analytics/useDashboardMetrics", () => ({
  useDashboardMetrics: () => ({ data: undefined }),
}));
vi.mock("@/hooks/logistics/useSLAMetrics", () => ({
  useSLAMetrics: () => ({ data: undefined }),
}));
vi.mock("@/hooks/logistics/useLogisticsCosts", () => ({
  useLogisticsCosts: () => ({ summary: undefined }),
}));
vi.mock("@/hooks/gamification/useGamification", () => ({
  useGamification: () => ({ userLevel: undefined }),
}));

import { FavoriteMetricsBar } from "./FavoriteMetricsBar";

const PADRAO = ["coletas-pendentes", "entregas-transito", "sla-cumprido"];

const ordemNaTela = () =>
  screen
    .getAllByTestId(/^metrica-/)
    .map((el) => el.dataset.testid?.replace("metrica-", ""));

const ordemSalva = () =>
  JSON.parse(window.localStorage.getItem("favorite-metrics") ?? "null");

const botao = (nome: string) => screen.getByRole("button", { name: nome });

const editar = () => fireEvent.click(botao("EDITAR GRID"));

const esperar = (ms = 0) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

beforeEach(() => {
  window.localStorage.clear();
  // jsdom nao tem layout: cada cartao ocupa uma coluna de 200px na ordem do DOM.
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      const cartoes = [
        ...document.querySelectorAll('[data-testid^="metrica-"]'),
      ];
      const i = cartoes.indexOf(this);
      const x = i < 0 ? 0 : i * 200;
      return new DOMRect(x, 0, i < 0 ? 0 : 180, i < 0 ? 0 : 100);
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FavoriteMetricsBar: reordenar metricas fixadas", () => {
  it("fora do modo edicao nao oferece mover", () => {
    render(<FavoriteMetricsBar />);

    expect(screen.queryByRole("button", { name: /^Mover / })).toBeNull();
    expect(ordemNaTela()).toEqual(PADRAO);
  });

  it("move pelos botoes, salva no localStorage e mantem apos remontar", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<FavoriteMetricsBar />);
    editar();

    await user.click(botao("Mover SLA Cumprido (%) para antes"));
    const esperada = ["coletas-pendentes", "sla-cumprido", "entregas-transito"];
    expect(ordemNaTela()).toEqual(esperada);
    expect(ordemSalva()).toEqual(esperada);

    unmount();
    render(<FavoriteMetricsBar />);
    expect(ordemNaTela()).toEqual(esperada);
  });

  it("funciona pelo teclado, sem perder o foco, e para nas pontas", async () => {
    const user = userEvent.setup();
    render(<FavoriteMetricsBar />);
    editar();

    const depois = botao("Mover Coletas Pendentes para depois");
    depois.focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{Enter}");

    expect(ordemNaTela()).toEqual([
      "entregas-transito",
      "sla-cumprido",
      "coletas-pendentes",
    ]);
    expect(depois).toHaveFocus();
    expect(depois).toHaveAttribute("aria-disabled", "true");

    await user.keyboard("{Enter}");
    expect(ordemSalva()).toEqual([
      "entregas-transito",
      "sla-cumprido",
      "coletas-pendentes",
    ]);
  });

  it("arrastar com o mouse troca a ordem e salva", async () => {
    render(<FavoriteMetricsBar />);
    editar();

    const cartao = screen.getByTestId("metrica-coletas-pendentes");
    fireEvent.mouseDown(cartao, { button: 0, clientX: 90, clientY: 50 });
    fireEvent.mouseMove(document, { clientX: 110, clientY: 50 });
    await esperar();
    fireEvent.mouseMove(document, { clientX: 490, clientY: 50 });
    await esperar();
    fireEvent.mouseUp(document);
    await esperar(60);

    const esperada = ["entregas-transito", "sla-cumprido", "coletas-pendentes"];
    expect(ordemNaTela()).toEqual(esperada);
    expect(ordemSalva()).toEqual(esperada);
  });

  it("arrastar com toque longo troca a ordem e salva", async () => {
    render(<FavoriteMetricsBar />);
    editar();

    const cartao = screen.getByTestId("metrica-sla-cumprido");
    const toque = (clientX: number) => ({
      touches: [{ clientX, clientY: 50 }],
    });
    fireEvent.touchStart(cartao, toque(490));
    await esperar(300);
    fireEvent.touchMove(cartao, toque(90));
    await esperar();
    fireEvent.touchEnd(cartao);
    await esperar(60);

    const esperada = ["sla-cumprido", "coletas-pendentes", "entregas-transito"];
    expect(ordemNaTela()).toEqual(esperada);
    expect(ordemSalva()).toEqual(esperada);
  });

  // O clique real so chega se o botao nao tiver iniciado um arraste.
  const gestos = {
    "toque demorado": async (alvo: HTMLElement) => {
      fireEvent.touchStart(alvo, { touches: [{ clientX: 90, clientY: 50 }] });
      await esperar(300);
      fireEvent.touchEnd(alvo);
      fireEvent.click(alvo);
      await esperar(60);
    },
    "mouse que escorrega": async (alvo: HTMLElement) => {
      fireEvent.mouseDown(alvo, { button: 0, clientX: 90, clientY: 50 });
      fireEvent.mouseMove(document, { clientX: 102, clientY: 50 });
      await esperar();
      fireEvent.mouseUp(alvo);
      fireEvent.click(alvo);
      await esperar(60);
    },
  };

  describe.each(Object.entries(gestos))("%s nos botoes", (_nome, gesto) => {
    it("no X remove a metrica", async () => {
      render(<FavoriteMetricsBar />);
      editar();

      const cartao = screen.getByTestId("metrica-entregas-transito");
      await gesto(within(cartao).getAllByRole("button")[0]!);

      expect(ordemSalva()).toEqual(["coletas-pendentes", "sla-cumprido"]);
    });

    it.each([
      ["antes", ["entregas-transito", "coletas-pendentes", "sla-cumprido"]],
      ["depois", ["coletas-pendentes", "sla-cumprido", "entregas-transito"]],
    ])("em mover para %s troca a ordem", async (lado, esperada) => {
      render(<FavoriteMetricsBar />);
      editar();

      await gesto(botao(`Mover Entregas em Trânsito para ${lado}`));

      expect(ordemSalva()).toEqual(esperada);
    });
  });
});
