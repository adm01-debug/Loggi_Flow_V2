import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import type { CalendarFilters } from "@/hooks/logistics/useLogisticsCalendar";

const estado = vi.hoisted(() => ({
  lista: {} as {
    data?: { id: string; nome_fantasia: string }[];
    isLoading: boolean;
    isError: boolean;
    refetch: () => void;
  },
}));

vi.mock("@/hooks/logistics/useLogisticsCalendar", () => ({
  useLogisticsCalendar: ({ transportadoraId }: CalendarFilters) => ({
    data: Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`,
      title: `CL-${i}`,
      date: new Date(2026, 11, 15),
      type: "coleta",
      status: "solicitada",
      transportadora: i === 0 ? "Rodonaves" : "Jadlog",
      transportadoraId: i === 0 ? "t1" : "t2",
      details: { numero: `${i}`, endereco: "Rua A, 1" },
    })).filter(
      (e) => !transportadoraId || e.transportadoraId === transportadoraId,
    ),
    isLoading: false,
    isError: false,
    error: null,
  }),
  useTransportadoras: () => estado.lista,
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select
      aria-label="Transportadora"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => children,
  SelectItem: ({
    value,
    children,
  }: {
    value: string;
    children: React.ReactNode;
  }) => <option value={value}>{children}</option>,
}));

import CalendarioLogistico from "@/pages/CalendarioLogistico";

const filtrar = (value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: "Transportadora" }), {
    target: { value },
  });

describe("CalendarioLogistico — filtro por transportadora", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 13, 10, 0, 0));
    estado.lista = {
      data: [{ id: "t1", nome_fantasia: "Rodonaves" }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    };
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("mostra so os eventos da escolhida e mantem a lotacao da doca inteira", () => {
    render(<CalendarioLogistico />);
    fireEvent.click(screen.getByText("15"));
    expect(screen.getByText("CL-1")).toBeInTheDocument();

    filtrar("t1");

    expect(screen.getByText("CL-0")).toBeInTheDocument();
    expect(screen.queryByText("CL-1")).not.toBeInTheDocument();
    expect(
      screen.getByText("10/8 — 2 acima da doca (todas as transportadoras)"),
    ).toBeInTheDocument();

    filtrar("todas");

    expect(screen.getByText("CL-1")).toBeInTheDocument();
    expect(screen.getByText("10/8 — 2 acima da doca")).toBeInTheDocument();
  });

  it("avisa quando a lista falha e permite tentar de novo", () => {
    estado.lista = { ...estado.lista, data: undefined, isError: true };
    render(<CalendarioLogistico />);

    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(estado.lista.refetch).toHaveBeenCalledTimes(1);
  });

  it("avisa quando nao ha transportadora homologada", () => {
    estado.lista = { ...estado.lista, data: [] };
    render(<CalendarioLogistico />);

    expect(
      screen.getByText("Nenhuma transportadora homologada"),
    ).toBeInTheDocument();
  });
});
