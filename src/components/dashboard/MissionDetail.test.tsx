/**
 * MissionDetail: painel de detalhe da missão (entrega/coleta) no dashboard.
 * O que estes casos protegem:
 *  - a timeline vinda dos eventos reais do rastreio e, quando não há evento,
 *    o fallback de snapshot (sem data fabricada) + o aviso de snapshot;
 *  - a formatação de data e o que aparece quando o dado está ausente — campo
 *    vazio aqui vira tela em branco para o dono;
 *  - o badge CRÍTICO/NOMINAL, que é a leitura de atraso da operação;
 *  - o ícone escolhido por status (stepIcon) e o callback do botão Bitrix.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type {
  TrackingEvent,
  UnifiedShipment,
} from "@/hooks/logistics/useUnifiedTracking";
import { MissionDetail } from "./MissionDetail";

const SEM_DADO = "—";
const ROTULO_PREVISAO = "Previsão";

function criarShipment(over: Partial<UnifiedShipment> = {}): UnifiedShipment {
  return {
    id: "abc12345-0000-4000-8000-000000000001",
    numero: "NF-9001",
    tipo: "entrega",
    status: "em_transito",
    statusLabel: "Em Trânsito",
    statusColor: "blue",
    origem: "São Paulo - SP",
    destino: "Campinas - SP",
    transportadora: "Rodonaves",
    transportadoraId: "t-1",
    previsao: "2026-03-20T10:30:00.000Z",
    dataEfetiva: null,
    codigoRastreamento: "RN123456789BR",
    nfRemessa: "9001",
    valorFrete: 120.5,
    cliente: "Cliente Alfa",
    atrasado: false,
    diasAtraso: 0,
    events: [],
    ...over,
  };
}

function criarEvento(over: Partial<TrackingEvent> = {}): TrackingEvent {
  return {
    id: "ev-1",
    timestamp: "2026-03-18T08:00:00.000Z",
    status: "em_transito",
    statusLabel: "Em Trânsito",
    description: "Objeto em deslocamento",
    source: "rodonaves",
    severity: "info",
    ...over,
  };
}

/** Classe do ícone lucide dentro do bullet da etapa (ex.: "lucide-truck"). */
function iconesDaTimeline(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll(".absolute.-left-8 svg")).map(
    (svg) =>
      (svg.getAttribute("class") ?? "")
        .split(" ")
        .find((c) => c.startsWith("lucide-")) ?? "",
  );
}

describe("MissionDetail — cabeçalho e dados da missão", () => {
  it("mostra status, previsão formatada em pt-BR e código de rastreio", () => {
    render(<MissionDetail shipment={criarShipment()} />);

    expect(
      screen.getByRole("heading", { level: 3, name: "Em Trânsito" }),
    ).toBeInTheDocument();
    expect(screen.getByText("RN123456789BR")).toBeInTheDocument();
    // 2026-03-20T10:30Z formatado como "dd 'de' MMM, HH:mm" no fuso local do runner.
    expect(
      screen.getAllByText(/^\d{2} de \w+\.?, \d{2}:\d{2}$/).length,
    ).toBeGreaterThan(0);
  });

  it("dado ausente não deixa campo vazio: previsão vira travessão, rastreio vira AGUARDANDO e cliente vira CLIENTE FINAL", () => {
    const { container } = render(
      <MissionDetail
        shipment={criarShipment({
          previsao: null,
          codigoRastreamento: null,
          cliente: null,
        })}
      />,
    );

    expect(screen.getByText("AGUARDANDO")).toBeInTheDocument();
    expect(screen.getByText("CLIENTE FINAL")).toBeInTheDocument();
    // Travessões: previsão + os dois placeholders fixos do bloco Bitrix.
    const travessoes = Array.from(container.querySelectorAll("p")).filter(
      (p) => p.textContent === SEM_DADO,
    );
    expect(travessoes.length).toBeGreaterThanOrEqual(3);
  });

  it("data em formato inválido é devolvida crua, sem quebrar a tela", () => {
    render(<MissionDetail shipment={criarShipment({ previsao: "ontem" })} />);
    // Aparece no card de Previsão e na etapa de previsão da timeline.
    expect(screen.getAllByText("ontem")).toHaveLength(2);
  });

  it("missão atrasada mostra CRÍTICO", () => {
    render(<MissionDetail shipment={criarShipment({ atrasado: true })} />);
    expect(screen.getByText("CRÍTICO")).toBeInTheDocument();
    expect(screen.queryByText("NOMINAL")).not.toBeInTheDocument();
  });

  it("missão em dia mostra NOMINAL", () => {
    render(<MissionDetail shipment={criarShipment({ atrasado: false })} />);
    expect(screen.getByText("NOMINAL")).toBeInTheDocument();
    expect(screen.queryByText("CRÍTICO")).not.toBeInTheDocument();
  });

  it("SPA ID do Bitrix usa só o primeiro bloco do id", () => {
    render(<MissionDetail shipment={criarShipment()} />);
    expect(screen.getByText(/SPA ID: abc12345/)).toBeInTheDocument();
  });

  it("entrega e coleta mostram ícones diferentes no cabeçalho", () => {
    const { container: entrega } = render(
      <MissionDetail shipment={criarShipment({ tipo: "entrega" })} />,
    );
    const iconeEntrega = entrega
      .querySelector(".w-14 svg")
      ?.getAttribute("class");

    const { container: coleta } = render(
      <MissionDetail shipment={criarShipment({ tipo: "coleta" })} />,
    );
    const iconeColeta = coleta
      .querySelector(".w-14 svg")
      ?.getAttribute("class");

    expect(iconeEntrega).toContain("lucide-package");
    expect(iconeColeta).toContain("lucide-truck");
  });

  it("clicar no atalho do Bitrix chama onOpenBitrix", () => {
    const onOpenBitrix = vi.fn();
    render(
      <MissionDetail shipment={criarShipment()} onOpenBitrix={onOpenBitrix} />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onOpenBitrix).toHaveBeenCalledTimes(1);
  });

  it("sem onOpenBitrix o clique não quebra", () => {
    render(<MissionDetail shipment={criarShipment()} />);
    expect(() => fireEvent.click(screen.getByRole("button"))).not.toThrow();
  });
});

describe("MissionDetail — timeline de eventos reais", () => {
  it("usa os eventos do rastreio e ordena do mais antigo para o mais novo", () => {
    const { container } = render(
      <MissionDetail
        shipment={criarShipment({
          events: [
            criarEvento({
              id: "ev-novo",
              timestamp: "2026-03-19T09:00:00.000Z",
              statusLabel: "Saiu para Entrega",
              status: "saiu_entrega",
              description: "Em rota final",
            }),
            criarEvento({
              id: "ev-antigo",
              timestamp: "2026-03-17T09:00:00.000Z",
              statusLabel: "Despachado",
              status: "despachado",
              description: "Saiu do CD",
            }),
          ],
        })}
      />,
    );

    const etapas = Array.from(
      container.querySelectorAll(".space-y-1 > div + p"),
    ).map((p) => p.textContent);
    expect(etapas).toEqual(["Saiu do CD", "Em rota final"]);
  });

  it("com eventos não mostra o aviso de snapshot", () => {
    render(
      <MissionDetail shipment={criarShipment({ events: [criarEvento()] })} />,
    );
    expect(screen.queryByText(/Snapshot da missão/)).not.toBeInTheDocument();
  });

  it("evento sem data mantém a lista estável e não imprime horário", () => {
    const { container } = render(
      <MissionDetail
        shipment={criarShipment({
          events: [
            criarEvento({
              id: "ev-sem-data",
              timestamp: null as unknown as string,
              description: "Sem horário",
            }),
            criarEvento({ id: "ev-com-data", description: "Com horário" }),
          ],
        })}
      />,
    );

    expect(screen.getByText("Sem horário")).toBeInTheDocument();
    expect(screen.getByText("Com horário")).toBeInTheDocument();
    // Só o evento com timestamp rende a tag de horário na timeline.
    expect(container.querySelectorAll(".space-y-1 span")).toHaveLength(1);
  });

  it("status do evento escolhe o ícone: entregue/finalizado iguais, trânsito e desconhecido diferentes", () => {
    const { container } = render(
      <MissionDetail
        shipment={criarShipment({
          events: [
            criarEvento({
              id: "e1",
              status: "entregue",
              timestamp: "2026-03-01T00:00:00.000Z",
            }),
            criarEvento({
              id: "e2",
              status: "finalizado",
              timestamp: "2026-03-02T00:00:00.000Z",
            }),
            criarEvento({
              id: "e3",
              status: "cancelado",
              timestamp: "2026-03-03T00:00:00.000Z",
            }),
            criarEvento({
              id: "e4",
              status: "EM_TRANSITO",
              timestamp: "2026-03-04T00:00:00.000Z",
            }),
            criarEvento({
              id: "e5",
              status: "pronto_despacho",
              timestamp: "2026-03-05T00:00:00.000Z",
            }),
            criarEvento({
              id: "e6",
              status: "status_que_nao_existe",
              timestamp: "2026-03-06T00:00:00.000Z",
            }),
          ],
        })}
      />,
    );

    const icones = iconesDaTimeline(container);
    expect(icones).toHaveLength(6);
    expect(icones[0]).toBe(icones[1]);
    expect(icones[1]).toBe(icones[2]);
    expect(icones[3]).toBe("lucide-truck");
    expect(icones[4]).toBe("lucide-package");
    expect(icones[5]).toBe("lucide-zap");
  });
});

describe("MissionDetail — fallback de snapshot (sem eventos)", () => {
  it("sem eventos mostra Status Atual e o aviso de snapshot", () => {
    render(
      <MissionDetail
        shipment={criarShipment({ events: [], previsao: null })}
      />,
    );

    expect(screen.getByText("Status Atual")).toBeInTheDocument();
    expect(screen.getByText(/Snapshot da missão/)).toBeInTheDocument();
    expect(screen.queryByText("Entrega Efetivada")).not.toBeInTheDocument();
    // Sem previsão não existe etapa de previsão: sobra só o rótulo do card.
    expect(screen.getAllByText(ROTULO_PREVISAO)).toHaveLength(1);
    expect(screen.queryByText("Entrega estimada")).not.toBeInTheDocument();
  });

  it("com previsão acrescenta a etapa Previsão", () => {
    render(<MissionDetail shipment={criarShipment({ events: [] })} />);
    // Rótulo do card + rótulo da etapa na timeline.
    expect(screen.getAllByText(ROTULO_PREVISAO)).toHaveLength(2);
    expect(screen.getByText("Entrega estimada")).toBeInTheDocument();
  });

  it("com data efetiva acrescenta a etapa Entrega Efetivada", () => {
    render(
      <MissionDetail
        shipment={criarShipment({
          events: [],
          dataEfetiva: "2026-03-19T18:00:00.000Z",
        })}
      />,
    );
    expect(screen.getByText("Entrega Efetivada")).toBeInTheDocument();
    expect(screen.getByText("Missão concluída")).toBeInTheDocument();
  });

  it("events undefined é tratado como sem eventos", () => {
    render(
      <MissionDetail
        shipment={criarShipment({
          events: undefined as unknown as TrackingEvent[],
        })}
      />,
    );
    expect(screen.getByText("Status Atual")).toBeInTheDocument();
    expect(screen.getByText(/Snapshot da missão/)).toBeInTheDocument();
  });
});
