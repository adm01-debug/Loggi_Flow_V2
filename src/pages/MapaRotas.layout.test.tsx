import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import MapaRotas from "./MapaRotas";

const { rotas } = vi.hoisted(() => ({ rotas: [] as unknown[] }));

vi.mock("@/components/map", () => ({
  MapboxMap: ({
    className,
    onMarkerClick,
  }: {
    className?: string;
    onMarkerClick: (id: string) => void;
  }) => (
    <div data-testid="mapa" className={className}>
      <button type="button" onClick={() => onMarkerClick("e1")}>
        pino
      </button>
    </div>
  ),
}));
vi.mock("@/components/logistics/ClimaAtualCard", () => ({
  ClimaAtualCard: () => null,
}));
vi.mock("@/hooks/logistics/useDeliveryRoutes", () => ({
  useDeliveryRoutes: () => ({
    data: rotas,
    isLoading: false,
    isError: false,
  }),
  getStatusColor: () => "#000",
  getStatusLabel: () => "",
}));
vi.mock("@/hooks/logistics/useMapWeatherSync", () => ({
  useMapWeatherSync: () => ({ riskZones: [] }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const consulta: Record<string, unknown> = {};
  for (const metodo of ["select", "order", "limit", "lte", "gte"]) {
    consulta[metodo] = () => consulta;
  }
  consulta.maybeSingle = () => Promise.resolve({ data: null });
  consulta.then = (ok: (r: { data: never[] }) => unknown) => ok({ data: [] });
  const canal: Record<string, unknown> = {};
  canal.on = () => canal;
  canal.subscribe = () => canal;
  return {
    supabase: {
      from: () => consulta,
      channel: () => canal,
      removeChannel: () => undefined,
    },
  };
});

const classes = (el: Element | null) => (el?.className ?? "").split(/\s+/);

describe("MapaRotas — altura do mapa no celular (E027)", () => {
  it("dá altura própria à caixa do mapa abaixo de lg", () => {
    render(
      <MemoryRouter>
        <MapaRotas />
      </MemoryRouter>,
    );

    const mapa = screen.getByTestId("mapa");
    const caixa = mapa.parentElement;
    const grade = caixa?.parentElement ?? null;

    expect(classes(mapa)).toContain("h-full");
    expect(classes(caixa)).toEqual(
      expect.arrayContaining([
        "h-[60vh]",
        "min-h-[400px]",
        "lg:h-auto",
        "lg:min-h-0",
      ]),
    );
    expect(classes(grade)).toEqual(
      expect.arrayContaining(["h-auto", "lg:h-[70vh]"]),
    );
    expect(classes(grade)).not.toContain("h-[70vh]");
  });
});

describe("MapaRotas — altura do mapa e dos eventos no desktop (E028)", () => {
  const montar = () =>
    render(
      <MemoryRouter>
        <MapaRotas />
      </MemoryRouter>,
    );

  it("limita a linha da grade para a lista de eventos rolar por dentro", () => {
    montar();

    const grade =
      screen.getByTestId("mapa").parentElement?.parentElement ?? null;
    const coluna = grade?.children[1] ?? null;
    const cartao = coluna?.firstElementChild ?? null;
    const lista = cartao?.children[1] ?? null;

    expect(classes(grade)).toContain("lg:grid-rows-[minmax(0,1fr)]");
    expect(classes(coluna)).toContain("min-h-0");
    expect(classes(cartao)).toContain("min-h-0");
    expect(classes(lista)).toEqual(
      expect.arrayContaining(["flex-1", "overflow-y-auto"]),
    );
  });

  it("mantém o painel da rota acima do controle de tempo e dentro do mapa", () => {
    rotas.push({
      id: "e1",
      numero_entrega: "ENT-001",
      status: "em_transito",
      endereco_entrega: "Rua A, 1",
      geocoded: false,
    });
    montar();
    fireEvent.click(screen.getByRole("button", { name: "pino" }));

    const painel = screen.getByText("Rota Selecionada").closest(".absolute");
    const tempo = screen.getByText("Temporal_Shift").closest(".absolute");

    expect(classes(painel)).toEqual(
      expect.arrayContaining([
        "z-40",
        "max-h-[calc(100%-11rem)]",
        "overflow-y-auto",
      ]),
    );
    expect(classes(tempo)).toContain("z-30");
    rotas.length = 0;
  });
});
