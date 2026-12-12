import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ler = (...partes: string[]) =>
  readFileSync(join(process.cwd(), "src", ...partes), "utf-8");

const mapa = ler("components", "map", "MapboxMap.tsx");
const wrapper = ler("components", "common", "MapaUtilizavel.tsx");

/**
 * Etapa 161/162 do plano de UX: no celular um dedo precisa rolar a pagina, nao
 * arrastar o mapa. O MapLibre expoe isso por `cooperativeGestures`; a versao
 * anterior do wrapper procurava `container.__map`, que nunca existe, entao o
 * arrasto continuava preso.
 */
describe("gestos do mapa no toque", () => {
  it("o mapa passa cooperativeGestures ao MapLibre", () => {
    expect(mapa).toContain("cooperativeGestures: !gestos.dragPan");
  });

  it("a decisao vem da regra pura e aparece para o usuario", () => {
    expect(mapa).toContain('from "@/lib/gestosDoMapa"');
    expect(mapa).toContain("{avisoDoisDedos}");
  });

  it("o wrapper marca data-no-swipe para o gesto de voltar", () => {
    expect(wrapper).toContain("data-no-swipe");
  });

  it("o wrapper nao mexe nos handlers do MapLibre por conta propria", () => {
    expect(wrapper).not.toContain('.maplibregl-map');
    expect(wrapper).not.toContain('dragPan');
  });
});
