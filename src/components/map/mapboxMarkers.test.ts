// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { criarElementoMarcador } from "./mapboxMarkers";

/**
 * O caminhao do rastreio girava para 45 graus fixos, apontando nordeste sem
 * nenhum dado de rumo. Sem telemetria o marcador tem que ficar parado.
 */
function svgDoCaminhao(heading?: number): SVGElement {
  const el = criarElementoMarcador({
    id: "veiculo",
    lat: -22.9,
    lng: -43.2,
    type: "truck",
    heading,
  });
  const svg = el.querySelector("svg");
  if (!svg) throw new Error("marcador sem svg");
  return svg;
}

describe("marcador do veiculo no mapa", () => {
  it("nao gira quando nao ha rumo medido", () => {
    expect(svgDoCaminhao().style.transform).toBe("");
  });

  it("gira exatamente o rumo recebido", () => {
    expect(svgDoCaminhao(45).style.transform).toBe("rotate(45deg)");
  });

  it("ignora rumo invalido em vez de virar norte", () => {
    expect(svgDoCaminhao(Number.NaN).style.transform).toBe("");
  });
});
