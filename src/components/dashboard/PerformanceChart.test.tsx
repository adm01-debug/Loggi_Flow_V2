/**
 * PerformanceChart: o gráfico dos indicadores do dashboard (área, barra, pizza).
 * O recharts não desenha em jsdom (ResponsiveContainer mede largura 0), então o
 * stub MÍNIMO abaixo registra o que o componente entrega à biblioteca — é isso
 * que define se o gráfico sai certo na tela. Os casos protegem:
 *  - os três tipos de gráfico e a série secundária opcional;
 *  - dado faltando: lista vazia, um único ponto, valor nulo/undefined no meio
 *    (gráfico que quebra com dado faltando derruba a tela do dono);
 *  - o total do donut (soma do dataKey) e o ciclo de cores quando há mais
 *    pontos que cores;
 *  - os callbacks do cabeçalho (atualizar, tela cheia) e o tooltip customizado.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";

const TIPO_BARRA = "bar";
const TIPO_PIZZA = "pie";
const CHAVE_VALOR = "total";
const ROTULO_EXPANDIR = "Expandir tela cheia";
const ROTULO_SAIR_FS = "Sair da tela cheia";
const TITULO = "Entregas por dia";
const FS_ELEMENT = "fullscreenElement";

interface Registro {
  tipo: string;
  props: Record<string, unknown>;
}

const { registro } = vi.hoisted(() => ({ registro: [] as Registro[] }));

// Stub mínimo do recharts: cada componente só anota os props recebidos e
// renderiza os filhos. O componente sob teste NÃO é stubado.
vi.mock("recharts", async () => {
  const ReactLib = await import("react");

  const criar = (tipo: string) => {
    const Stub = (props: Record<string, unknown>) => {
      registro.push({ tipo, props });
      return ReactLib.createElement(
        "div",
        { "data-stub": tipo },
        props.children as React.ReactNode,
      );
    };
    Stub.displayName = `Stub${tipo}`;
    return Stub;
  };

  // O Tooltip recebe o CustomTooltip em `content`: renderizamos as duas pontas
  // (com e sem dado ativo) para provar o que o tooltip mostra e o que esconde.
  const Tooltip = (props: Record<string, unknown>) => {
    registro.push({ tipo: "Tooltip", props });
    const content = props.content as React.ReactElement | undefined;
    if (!content) return null;
    return ReactLib.createElement(
      "div",
      { "data-stub": "Tooltip" },
      ReactLib.cloneElement(content, {
        active: true,
        label: "12/03",
        payload: [
          { name: "Entregas", value: 42, color: "#3b82f6", dataKey: "total" },
          {
            name: "Coletas",
            value: 7,
            dataKey: "c",
            payload: { fill: "#f00" },
          },
        ],
      }),
      ReactLib.cloneElement(content, { active: false, payload: [] }),
    );
  };
  Tooltip.displayName = "StubTooltip";

  return {
    ResponsiveContainer: criar("ResponsiveContainer"),
    AreaChart: criar("AreaChart"),
    Area: criar("Area"),
    BarChart: criar("BarChart"),
    Bar: criar("Bar"),
    PieChart: criar("PieChart"),
    Pie: criar("Pie"),
    Cell: criar("Cell"),
    XAxis: criar("XAxis"),
    YAxis: criar("YAxis"),
    CartesianGrid: criar("CartesianGrid"),
    Tooltip,
  };
});

import { PerformanceChart } from "./PerformanceChart";

const DADOS = [
  { name: "01/03", total: 10, coletas: 4 },
  { name: "02/03", total: 20, coletas: 6 },
  { name: "03/03", total: 30, coletas: 8 },
];

type ChartProps = React.ComponentProps<typeof PerformanceChart>;

function montar(over: Partial<ChartProps> = {}) {
  return render(
    <PerformanceChart
      title={TITULO}
      data={DADOS}
      dataKey={CHAVE_VALOR}
      {...over}
    />,
  );
}

function props(tipo: string): Record<string, unknown> | undefined {
  return registro.find((r) => r.tipo === tipo)?.props;
}

function todos(tipo: string): Registro[] {
  return registro.filter((r) => r.tipo === tipo);
}

function fills(): unknown[] {
  return todos("Cell").map((c) => c.props.fill);
}

function definir(alvo: object, chave: string, value: unknown) {
  Object.defineProperty(alvo, chave, {
    value,
    configurable: true,
    writable: true,
  });
}

const requestFullscreen = vi.fn(() => Promise.resolve());
const exitFullscreen = vi.fn(() => Promise.resolve());

beforeEach(() => {
  registro.length = 0;
  requestFullscreen.mockClear();
  exitFullscreen.mockClear();
  definir(HTMLElement.prototype, "requestFullscreen", requestFullscreen);
  definir(document, "exitFullscreen", exitFullscreen);
  definir(document, FS_ELEMENT, null);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PerformanceChart — gráfico de área (padrão)", () => {
  it("entrega os dados e a chave da série ao AreaChart", () => {
    montar();
    expect(props("AreaChart")?.data).toEqual(DADOS);
    expect(todos("Area")).toHaveLength(1);
    expect(todos("Area")[0].props.dataKey).toBe(CHAVE_VALOR);
    expect(props("XAxis")?.dataKey).toBe("name");
  });

  it("série secundária só existe quando secondaryDataKey é passado", () => {
    montar({ secondaryDataKey: "coletas" });
    const areas = todos("Area");
    expect(areas).toHaveLength(2);
    expect(areas[1].props.dataKey).toBe("coletas");
    // Legenda do rodapé anuncia as duas séries.
    expect(screen.getByText("DATA CORE 02")).toBeInTheDocument();
    expect(screen.getByText("coletas")).toBeInTheDocument();
  });

  it("xAxisKey customizado chega ao eixo X", () => {
    montar({ xAxisKey: "dia" });
    expect(props("XAxis")?.dataKey).toBe("dia");
  });

  it("lista vazia não quebra: o gráfico é montado sem nenhum ponto", () => {
    montar({ data: [] });
    expect(props("AreaChart")?.data).toEqual([]);
    expect(todos("Cell")).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(TITULO);
  });

  it("um único ponto é repassado inteiro", () => {
    const um = [{ name: "01/03", total: 1 }];
    montar({ data: um });
    expect(props("AreaChart")?.data).toEqual(um);
  });

  it("valor nulo no meio dos dados é repassado sem conversão silenciosa", () => {
    const comNulo = [
      { name: "01/03", total: 10 },
      { name: "02/03", total: null },
      { name: "03/03", total: 30 },
    ];
    montar({ data: comNulo });
    expect(props("AreaChart")?.data).toEqual(comNulo);
  });
});

describe("PerformanceChart — gráfico de barras", () => {
  it("uma célula por ponto, com a cor correspondente", () => {
    montar({ type: TIPO_BARRA });
    expect(props("BarChart")?.data).toEqual(DADOS);
    expect(props("Bar")?.dataKey).toBe(CHAVE_VALOR);
    expect(fills()).toEqual([
      "url(#barGrad-0)",
      "url(#barGrad-1)",
      "url(#barGrad-2)",
    ]);
  });

  it("mais pontos que cores: a paleta recicla do começo", () => {
    montar({
      type: TIPO_BARRA,
      colors: ["#111", "#222"],
      data: [
        { name: "a", total: 1 },
        { name: "b", total: 2 },
        { name: "c", total: 3 },
        { name: "d", total: 4 },
      ],
    });
    expect(fills()).toEqual([
      "url(#barGrad-0)",
      "url(#barGrad-1)",
      "url(#barGrad-0)",
      "url(#barGrad-1)",
    ]);
  });

  it("barras sem dado nenhum não geram célula", () => {
    montar({ type: TIPO_BARRA, data: [] });
    expect(fills()).toEqual([]);
    expect(props("BarChart")?.data).toEqual([]);
  });
});

describe("PerformanceChart — donut (pizza)", () => {
  it("soma o dataKey no centro e cria uma fatia por ponto", () => {
    montar({ type: TIPO_PIZZA });
    expect(props("Pie")?.dataKey).toBe(CHAVE_VALOR);
    expect(todos("Cell")).toHaveLength(DADOS.length);
    expect(screen.getByText("60")).toBeInTheDocument();
    expect(screen.getByText("NEXUS TOTAL")).toBeInTheDocument();
  });

  it("valor nulo, undefined e texto não viram NaN no total", () => {
    montar({
      type: TIPO_PIZZA,
      data: [
        { name: "a", total: 5 },
        { name: "b", total: null },
        { name: "c" },
        { name: "d", total: "xx" },
        { name: "e", total: 5 },
      ],
    });
    expect(screen.getByText("10")).toBeInTheDocument();
  });

  it("lista vazia mostra total zero (não existe estado vazio dedicado)", () => {
    montar({ type: TIPO_PIZZA, data: [] });
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(todos("Cell")).toHaveLength(0);
  });

  it("as fatias usam as cores informadas, reciclando quando faltam", () => {
    montar({ type: TIPO_PIZZA, colors: ["#aaa", "#bbb"] });
    expect(fills()).toEqual(["#aaa", "#bbb", "#aaa"]);
  });
});

describe("PerformanceChart — tooltip customizado", () => {
  it("com dado ativo mostra rótulo, nome e valor de cada série", () => {
    montar();
    expect(screen.getByText("12/03")).toBeInTheDocument();
    expect(screen.getByText("Entregas")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
    expect(screen.getByText("Coletas")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("sem dado ativo o tooltip não renderiza nada", () => {
    montar();
    // "DATA NODE SECURED" é o cabeçalho do tooltip: só a instância ativa o tem.
    expect(screen.getAllByText("DATA NODE SECURED")).toHaveLength(1);
  });
});

describe("PerformanceChart — cabeçalho e ações", () => {
  it("mostra título, subtítulo e o selo de fluxo ao vivo", () => {
    montar({ subtitle: "últimos 30 dias", performanceMode: true });
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(TITULO);
    expect(screen.getByText("últimos 30 dias")).toBeInTheDocument();
    expect(screen.getByText("Live Flow Active")).toBeInTheDocument();
  });

  it("sem subtítulo e sem performanceMode nada extra aparece", () => {
    montar();
    expect(screen.queryByText("Live Flow Active")).toBeNull();
  });

  it("atualizar gira o ícone e para sozinho depois de 700ms", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    montar();
    const botao = screen.getByLabelText("Atualizar dados do gráfico");
    const classe = () => botao.querySelector("svg")?.getAttribute("class");

    expect(classe()).not.toContain("animate-spin");
    fireEvent.click(botao);
    expect(classe()).toContain("animate-spin");
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(classe()).not.toContain("animate-spin");
  });

  it("expandir pede tela cheia ao elemento do gráfico", () => {
    montar();
    fireEvent.click(screen.getByLabelText(ROTULO_EXPANDIR));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  it("já em tela cheia, o mesmo botão sai da tela cheia", () => {
    const { container } = montar();
    definir(document, FS_ELEMENT, container.firstChild);
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });

    fireEvent.click(screen.getByLabelText(ROTULO_SAIR_FS));
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(requestFullscreen).not.toHaveBeenCalled();
  });

  it("tela cheia negada pelo navegador não derruba o gráfico", async () => {
    requestFullscreen.mockReturnValueOnce(
      Promise.reject(new Error("negado")) as unknown as Promise<void>,
    );
    montar();
    fireEvent.click(screen.getByLabelText(ROTULO_EXPANDIR));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(TITULO);
  });

  it("falha ao sair da tela cheia também é absorvida", async () => {
    exitFullscreen.mockReturnValueOnce(
      Promise.reject(new Error("negado")) as unknown as Promise<void>,
    );
    const { container } = montar();
    definir(document, FS_ELEMENT, container.firstChild);
    act(() => {
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    fireEvent.click(screen.getByLabelText(ROTULO_SAIR_FS));
    await act(async () => {
      await Promise.resolve();
    });
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
  });

  it("deixa de ouvir fullscreenchange ao desmontar", () => {
    const { unmount } = montar();
    unmount();
    definir(document, FS_ELEMENT, document.body);
    expect(() =>
      document.dispatchEvent(new Event("fullscreenchange")),
    ).not.toThrow();
  });
});

describe("PerformanceChart — ref e classe", () => {
  it("ref de objeto recebe o nó do gráfico", () => {
    const ref = React.createRef<HTMLDivElement>();
    montar({ ref });
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it("ref de função é chamada com o nó", () => {
    const ref = vi.fn();
    montar({ ref });
    expect(ref).toHaveBeenCalled();
    expect(ref.mock.calls[0][0]).toBeInstanceOf(HTMLElement);
  });

  it("className extra é aplicada no container", () => {
    const { container } = montar({ className: "minha-classe" });
    expect(container.firstChild).toHaveClass("minha-classe");
  });
});
