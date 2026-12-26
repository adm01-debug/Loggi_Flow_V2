import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import MapaRotas from "./MapaRotas";

vi.mock("@/components/map", () => ({
  MapboxMap: ({ className }: { className?: string }) => (
    <div data-testid="mapa" className={className} />
  ),
}));
vi.mock("@/hooks/logistics/useDeliveryRoutes", () => ({
  useDeliveryRoutes: () => ({ data: [], isLoading: false, isError: false }),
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
