import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

const criados = vi.hoisted(() => ({ total: 0 }));

vi.mock("maplibre-gl", () => {
  class Mapa {
    constructor() {
      criados.total += 1;
    }
    addControl() {}
    on() {}
    once() {}
    remove() {}
    setStyle() {}
    easeTo() {}
    getZoom() {
      return 5;
    }
  }
  class Controle {}
  return {
    Map: Mapa,
    NavigationControl: Controle,
    FullscreenControl: Controle,
    ScaleControl: Controle,
    AttributionControl: Controle,
    setWorkerUrl: vi.fn(),
  };
});

import { MapboxMap } from "./MapboxMap";

describe("MapboxMap", () => {
  it("nao recria o mapa quando a tela re-renderiza", () => {
    const { rerender } = render(<MapboxMap markers={[]} />);
    rerender(<MapboxMap markers={[]} />);
    rerender(<MapboxMap markers={[]} riskZones={[]} />);
    expect(criados.total).toBe(1);
  });
});
