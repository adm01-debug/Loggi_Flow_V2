import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render } from "@testing-library/react";

// Imita as regras do MapLibre que quebravam a tela com o mapa persistente.
type MapaFalso = {
  camadas: Map<string, string>;
  setStyle: ReturnType<typeof vi.fn>;
  carregar: () => void;
};
const mapas = vi.hoisted(() => [] as MapaFalso[]);

vi.mock("maplibre-gl", () => {
  class Mapa {
    fontes = new Set<string>();
    camadas = new Map<string, string>();
    carregado = false;
    setStyle = vi.fn();
    eventos: Record<string, () => void> = {};
    constructor() {
      mapas.push(this);
    }
    on(nome: string, fn: () => void) {
      this.eventos[nome] = fn;
    }
    carregar() {
      this.carregado = true;
      this.eventos.load();
    }
    addSource(id: string) {
      if (!this.carregado) throw new Error("Style is not done loading");
      if (this.fontes.has(id)) throw new Error(`Source "${id}" already exists`);
      this.fontes.add(id);
    }
    getSource(id: string) {
      return this.fontes.has(id) ? {} : undefined;
    }
    removeSource(id: string) {
      for (const [camada, fonte] of this.camadas)
        if (fonte === id)
          throw new Error(`Source "${id}" is in use by layer "${camada}"`);
      this.fontes.delete(id);
    }
    addLayer({ id, source }: { id: string; source: string }) {
      this.camadas.set(id, source);
    }
    getLayer(id: string) {
      return this.camadas.has(id) ? {} : undefined;
    }
    removeLayer(id: string) {
      this.camadas.delete(id);
    }
    addControl() {}
    addImage() {}
    setSky() {}
    remove() {}
    easeTo() {}
    fitBounds() {}
    isStyleLoaded() {
      return this.carregado;
    }
    once(nome: string, fn: () => void) {
      this.eventos[nome] = fn;
    }
    getZoom() {
      return 5;
    }
  }
  class Peca {
    setLngLat() {
      return this;
    }
    setPopup() {
      return this;
    }
    setHTML() {
      return this;
    }
    addTo() {
      return this;
    }
    extend() {
      return this;
    }
    remove() {}
  }
  return {
    Map: Mapa,
    Marker: Peca,
    Popup: Peca,
    LngLatBounds: Peca,
    NavigationControl: Peca,
    FullscreenControl: Peca,
    ScaleControl: Peca,
    AttributionControl: Peca,
    setWorkerUrl: vi.fn(),
  };
});

import { MapboxMap } from "./MapboxMap";

type Props = Parameters<typeof MapboxMap>[0];
const pinos = [{ id: "a", lat: -23.5, lng: -46.6 }] as Props["markers"];
const zonas = [
  { center: [-40, -10] as [number, number], severity: "high" },
] as Props["riskZones"];
// Objeto novo a cada render, como na ficha da entrega.
const tela = (extra: Partial<Parameters<typeof MapboxMap>[0]> = {}) => (
  <MapboxMap
    markers={pinos}
    originMarker={{ lat: -23, lng: -46 }}
    riskZones={zonas}
    showRoute
    {...extra}
  />
);
const rotas = () =>
  [...mapas.at(-1)!.camadas.keys()].filter((c) => c.startsWith("route-"));

describe("MapboxMap com o mapa persistente", () => {
  beforeEach(() => {
    mapas.length = 0;
  });

  it("redesenha as rotas sem quebrar nem apagar as zonas", () => {
    const { rerender } = render(tela());
    act(() => mapas[0].carregar());
    rerender(tela());
    rerender(tela());

    expect(mapas).toHaveLength(1);
    expect(rotas()).toHaveLength(5);
    expect(mapas[0].camadas.has("risk-zones-layer")).toBe(true);
    expect(mapas[0].setStyle).not.toHaveBeenCalled();
  });

  it("tira a rota quando os pinos acabam", () => {
    const { rerender } = render(tela());
    act(() => mapas[0].carregar());
    rerender(tela({ markers: [] }));

    expect(rotas()).toHaveLength(0);
  });

  it("espera o mapa recriado carregar antes de desenhar", () => {
    const { rerender } = render(tela());
    act(() => mapas[0].carregar());
    rerender(tela({ pitch: 45 }));
    expect(mapas).toHaveLength(2);

    act(() => mapas[1].carregar());
    expect(rotas()).toHaveLength(5);
    expect(mapas[1].camadas.has("risk-zones-layer")).toBe(true);
  });
});
