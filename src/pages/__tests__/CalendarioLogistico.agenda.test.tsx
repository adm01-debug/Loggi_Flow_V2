// Etapa 086 — o calendario avisa quando o dia estoura a doca e resume o dia aberto.
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { CalendarEvent } from "@/hooks/logistics/useLogisticsCalendar";

const estado = vi.hoisted(() => ({
  eventos: [] as unknown[],
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/hooks/logistics/useLogisticsCalendar", () => ({
  useLogisticsCalendar: () => ({
    data: estado.eventos,
    isLoading: false,
    isError: false,
    error: null,
  }),
  useTransportadoras: () => ({ data: [], isLoading: false, isError: false }),
}));

import CalendarioLogistico from "@/pages/CalendarioLogistico";

/** 15/12/2026 e 16/12/2026 — o mes exibido e o do relogio fixo. */
const DIA_CHEIO = new Date(2026, 11, 15);
const DIA_FOLGADO = new Date(2026, 11, 16);

function coleta(id: string, dia: Date, status = "solicitada"): CalendarEvent {
  return {
    id,
    title: `CL-${id}`,
    date: dia,
    type: "coleta",
    status,
    transportadora: "Rodonaves",
    transportadoraId: "t1",
    details: { numero: id, endereco: "Rua A, 1" },
  };
}

describe("CalendarioLogistico — agenda de doca (etapa 086)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 13, 10, 0, 0));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("marca o dia que passa da capacidade e nao marca o dia folgado", () => {
    estado.eventos = [
      ...Array.from({ length: 10 }, (_, i) => coleta(`a${i}`, DIA_CHEIO)),
      coleta("b1", DIA_FOLGADO),
    ];
    render(<CalendarioLogistico />);

    expect(screen.getAllByText("doca cheia")).toHaveLength(1);
  });

  it("resume o dia aberto com o excedente na doca", () => {
    estado.eventos = Array.from({ length: 10 }, (_, i) =>
      coleta(`a${i}`, DIA_CHEIO),
    );
    render(<CalendarioLogistico />);

    fireEvent.click(screen.getByText("15"));
    expect(screen.getByText("10/8 — 2 acima da doca")).toBeInTheDocument();
  });

  it("resume o dia aberto dentro da capacidade", () => {
    estado.eventos = [coleta("b1", DIA_FOLGADO), coleta("b2", DIA_FOLGADO)];
    render(<CalendarioLogistico />);

    fireEvent.click(screen.getByText("16"));
    expect(screen.getByText("2/8 na doca")).toBeInTheDocument();
  });
});
