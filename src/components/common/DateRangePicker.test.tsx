/**
 * DateRangePicker: define o período de qualquer relatório ou filtro da operação.
 * Período errado = relatório errado, então estes casos travam:
 *  - cada preset (`dateRangePresets`), com a data do sistema fixada, devolvendo
 *    exatamente o intervalo prometido pelo rótulo;
 *  - o que o componente devolve ao pai em cada interação: preset, escolha manual
 *    de início/fim, inversão da ordem, limpar pelo "X" e pelo botão "Limpar";
 *  - o rótulo do botão (vazio, só início, intervalo completo, preset) e a
 *    contagem de dias selecionados.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import type { DateRange } from "react-day-picker";
import {
  DateRangePicker,
  dateRangePresets,
} from "@/components/common/DateRangePicker";

// Quarta-feira, 18 de março de 2026, meio-dia local: data fixa para que
// "hoje", "esta semana", "este mês" e "este trimestre" sejam verificáveis.
const AGORA = new Date(2026, 2, 18, 12, 0, 0);
const PLACEHOLDER = "Selecione o período";

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function intervalo(r: { from: Date; to: Date }): [string, string] {
  return [iso(r.from), iso(r.to)];
}

beforeEach(() => {
  vi.setSystemTime(AGORA);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("dateRangePresets — o intervalo que cada atalho promete", () => {
  it("hoje e ontem são um único dia", () => {
    expect(intervalo(dateRangePresets.today())).toEqual([
      "2026-03-18",
      "2026-03-18",
    ]);
    expect(intervalo(dateRangePresets.yesterday())).toEqual([
      "2026-03-17",
      "2026-03-17",
    ]);
  });

  it("últimos 7/14/30/90 dias incluem hoje (borda: 7 dias = hoje + 6)", () => {
    expect(intervalo(dateRangePresets.last7Days())).toEqual([
      "2026-03-12",
      "2026-03-18",
    ]);
    expect(intervalo(dateRangePresets.last14Days())).toEqual([
      "2026-03-05",
      "2026-03-18",
    ]);
    expect(intervalo(dateRangePresets.last30Days())).toEqual([
      "2026-02-17",
      "2026-03-18",
    ]);
    expect(intervalo(dateRangePresets.last90Days())).toEqual([
      "2025-12-19",
      "2026-03-18",
    ]);
  });

  it("esta semana e semana passada seguem domingo→sábado do pt-BR", () => {
    expect(intervalo(dateRangePresets.thisWeek())).toEqual([
      "2026-03-15",
      "2026-03-21",
    ]);
    expect(intervalo(dateRangePresets.lastWeek())).toEqual([
      "2026-03-08",
      "2026-03-14",
    ]);
  });

  it("este mês e mês passado pegam o mês inteiro (borda: fevereiro de ano não bissexto)", () => {
    expect(intervalo(dateRangePresets.thisMonth())).toEqual([
      "2026-03-01",
      "2026-03-31",
    ]);
    expect(intervalo(dateRangePresets.lastMonth())).toEqual([
      "2026-02-01",
      "2026-02-28",
    ]);
  });

  it("este trimestre vai de janeiro a março", () => {
    expect(intervalo(dateRangePresets.thisQuarter())).toEqual([
      "2026-01-01",
      "2026-03-31",
    ]);
  });

  it("todo preset devolve início menor ou igual ao fim", () => {
    const chaves = Object.keys(dateRangePresets) as Array<
      keyof typeof dateRangePresets
    >;
    expect(chaves).toHaveLength(11);
    for (const chave of chaves) {
      const r = dateRangePresets[chave]();
      expect(r.from.getTime()).toBeLessThanOrEqual(r.to.getTime());
    }
  });
});

describe("DateRangePicker — rótulo do botão", () => {
  it("sem valor mostra o placeholder", () => {
    render(<DateRangePicker onChange={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: new RegExp(PLACEHOLDER) }),
    ).toBeInTheDocument();
  });

  it("placeholder customizado é respeitado", () => {
    render(<DateRangePicker onChange={vi.fn()} placeholder="Escolha aí" />);
    expect(screen.getByText("Escolha aí")).toBeInTheDocument();
  });

  it("só com início mostra uma data", () => {
    render(
      <DateRangePicker
        onChange={vi.fn()}
        value={{ from: new Date(2026, 2, 10), to: undefined }}
      />,
    );
    expect(screen.getByText("10/03/2026")).toBeInTheDocument();
  });

  it("com intervalo mostra as duas pontas (versão larga e curta)", () => {
    render(
      <DateRangePicker
        onChange={vi.fn()}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 20) }}
      />,
    );
    expect(screen.getByText(/10\/03\/2026 - 20\/03\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/10\/03 - 20\/03/)).toBeInTheDocument();
  });

  it("disabled deixa o botão inerte", () => {
    render(<DateRangePicker onChange={vi.fn()} disabled />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("DateRangePicker — atalhos de período", () => {
  it("clicar em 'Últimos 7 dias' devolve o intervalo ao pai e fecha o popover", () => {
    const onChange = vi.fn();
    render(<DateRangePicker onChange={onChange} />);

    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(PLACEHOLDER) }),
    );
    fireEvent.click(screen.getByText("Últimos 7 dias"));

    expect(onChange).toHaveBeenCalledTimes(1);
    const recebido = onChange.mock.calls[0][0] as { from: Date; to: Date };
    expect(intervalo(recebido)).toEqual(["2026-03-12", "2026-03-18"]);
    expect(screen.queryByText("Atalhos")).not.toBeInTheDocument();
  });

  it("depois do preset o botão passa a mostrar o rótulo do atalho, não as datas", () => {
    function Pai() {
      const [value, setValue] = React.useState<DateRange | undefined>();
      return <DateRangePicker value={value} onChange={setValue} />;
    }
    render(<Pai />);

    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(PLACEHOLDER) }),
    );
    fireEvent.click(screen.getByText("Este mês"));

    expect(screen.getByText("Este mês")).toBeInTheDocument();
    expect(screen.queryByText(/01\/03\/2026 - 31\/03\/2026/)).toBeNull();
  });

  it("showPresets=false esconde a coluna de atalhos", () => {
    render(<DateRangePicker onChange={vi.fn()} showPresets={false} />);
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(PLACEHOLDER) }),
    );
    expect(screen.queryByText("Atalhos")).not.toBeInTheDocument();
    expect(screen.getByText("Aplicar")).toBeInTheDocument();
  });

  it("os 11 atalhos aparecem na lista", () => {
    render(<DateRangePicker onChange={vi.fn()} />);
    fireEvent.click(
      screen.getByRole("button", { name: new RegExp(PLACEHOLDER) }),
    );
    expect(screen.getByText("Hoje")).toBeInTheDocument();
    expect(screen.getByText("Ontem")).toBeInTheDocument();
    expect(screen.getByText("Semana passada")).toBeInTheDocument();
    expect(screen.getByText("Este trimestre")).toBeInTheDocument();
    expect(screen.getByText("Últimos 90 dias")).toBeInTheDocument();
  });
});

/** Botão de um dia do primeiro mês do calendário aberto. */
function clicarDia(dia: string) {
  const primeiroMes = document.querySelectorAll("table")[0];
  const botao = Array.from(primeiroMes.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === dia,
  );
  if (!botao) throw new Error(`dia ${dia} não encontrado no calendário`);
  fireEvent.click(botao);
}

/** Pai controlado: devolve o que o componente mandou, como a tela real faz. */
function montarControlado(inicial?: DateRange) {
  const recebidos: Array<DateRange | undefined> = [];
  function Pai() {
    const [value, setValue] = React.useState<DateRange | undefined>(inicial);
    return (
      <DateRangePicker
        value={value}
        onChange={(r) => {
          recebidos.push(r);
          setValue(r);
        }}
      />
    );
  }
  const utils = render(<Pai />);
  return { recebidos, ...utils };
}

describe("DateRangePicker — escolha manual no calendário", () => {
  function abrir() {
    fireEvent.click(screen.getAllByRole("button")[0]);
  }

  it("um clique no dia já devolve um período de um dia só (react-day-picker v10 manda from=to) e fecha o popover", () => {
    const { recebidos } = montarControlado();
    abrir();
    clicarDia("10");

    expect(recebidos).toHaveLength(1);
    expect(intervalo(recebidos[0] as { from: Date; to: Date })).toEqual([
      "2026-03-10",
      "2026-03-10",
    ]);
    // Fechou porque `handleCustomSelect` só fecha com from E to — e já vieram os dois.
    expect(screen.queryByText("Atalhos")).not.toBeInTheDocument();
  });

  it("reabrindo e clicando num dia posterior o período vira 10→20", () => {
    const { recebidos } = montarControlado();
    abrir();
    clicarDia("10");
    abrir();
    clicarDia("20");

    const final = recebidos[recebidos.length - 1] as { from: Date; to: Date };
    expect(intervalo(final)).toEqual(["2026-03-10", "2026-03-20"]);
  });

  it("escolher o fim antes do início não devolve período invertido ao pai", () => {
    const { recebidos } = montarControlado();
    abrir();
    clicarDia("20");
    abrir();
    clicarDia("10");

    const final = recebidos[recebidos.length - 1]!;
    expect(final.from).toBeDefined();
    expect(final.to).toBeDefined();
    expect((final.from as Date).getTime()).toBeLessThanOrEqual(
      (final.to as Date).getTime(),
    );
  });

  it("período já recebido do pai aparece selecionado no calendário", () => {
    render(
      <DateRangePicker
        onChange={vi.fn()}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 12) }}
      />,
    );
    abrir();
    const selecionados = document.querySelectorAll('[aria-selected="true"]');
    expect(selecionados.length).toBeGreaterThanOrEqual(3);
  });

  it("mostra a quantidade de dias selecionados, contando as duas pontas", () => {
    render(
      <DateRangePicker
        onChange={vi.fn()}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 20) }}
      />,
    );
    abrir();
    expect(screen.getByText(/11 dias selecionados/)).toBeInTheDocument();
  });

  it("um único dia conta como 1 dia selecionado", () => {
    const dia = new Date(2026, 2, 10);
    render(
      <DateRangePicker onChange={vi.fn()} value={{ from: dia, to: dia }} />,
    );
    abrir();
    expect(screen.getByText(/1 dias selecionados/)).toBeInTheDocument();
  });

  it("sem período completo não mostra contagem de dias", () => {
    render(
      <DateRangePicker
        onChange={vi.fn()}
        value={{ from: new Date(2026, 2, 10), to: undefined }}
      />,
    );
    abrir();
    expect(screen.queryByText(/dias selecionados/)).toBeNull();
  });
});

describe("DateRangePicker — limpar e aplicar", () => {
  it("o X no botão limpa o período e avisa o pai com undefined", () => {
    const onChange = vi.fn();
    const { container } = render(
      <DateRangePicker
        onChange={onChange}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 20) }}
      />,
    );

    const svgs = container.querySelectorAll("button svg");
    // Com valor, o segundo ícone do botão é o X de limpar (sem valor seria o chevron).
    expect(svgs[1].getAttribute("class")).toContain("lucide-x");
    fireEvent.click(svgs[1]);

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("sem valor o botão mostra o chevron e não há o que limpar", () => {
    const { container } = render(<DateRangePicker onChange={vi.fn()} />);
    expect(
      container.querySelectorAll("button svg")[1].getAttribute("class"),
    ).toContain("lucide-chevron-down");
  });

  it("o botão 'Limpar' do rodapé zera o período", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker
        onChange={onChange}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 20) }}
      />,
    );
    fireEvent.click(screen.getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("Limpar"));

    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it("'Limpar' depois de um preset volta o rótulo ao placeholder", () => {
    function Pai() {
      const [value, setValue] = React.useState<DateRange | undefined>();
      return <DateRangePicker value={value} onChange={setValue} />;
    }
    render(<Pai />);

    fireEvent.click(screen.getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("Hoje"));
    expect(screen.getByText("Hoje")).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("Limpar"));

    expect(screen.getByText(PLACEHOLDER)).toBeInTheDocument();
  });

  it("'Aplicar' fecha o popover sem mexer no período", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker
        onChange={onChange}
        value={{ from: new Date(2026, 2, 10), to: new Date(2026, 2, 20) }}
      />,
    );
    fireEvent.click(screen.getAllByRole("button")[0]);
    fireEvent.click(screen.getByText("Aplicar"));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText("Atalhos")).not.toBeInTheDocument();
  });
});
