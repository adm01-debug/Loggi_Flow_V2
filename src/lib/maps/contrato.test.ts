import { describe, expect, it } from "vitest";
import {
  criarResultado,
  resultadoExpirado,
  resultadoTemTrilha,
  type ContratoDeProvedorDeMapa,
} from "./contrato";
import { podeDesenharNoMapa, precisaRegeocodificar } from "./licenca";

describe("contrato de provedor de mapas", () => {
  it("todo resultado carrega provedor, obtido_em e expira_em", () => {
    const resultado = criarResultado(
      { latitude: -25.4, longitude: -49.2 },
      { provedor: "mapbox", validadeDias: 30, agora: new Date("2026-12-12T10:00:00Z") },
    );
    expect(resultado.provedor).toBe("mapbox");
    expect(resultado.obtido_em).toBe("2026-12-12T10:00:00.000Z");
    expect(resultado.expira_em).toBe("2027-01-11T10:00:00.000Z");
    expect(resultadoTemTrilha(resultado)).toBe(true);
  });

  it("sem validade o resultado nao expira", () => {
    const resultado = criarResultado({ ok: true }, { provedor: "openstreetmap" });
    expect(resultado.expira_em).toBeNull();
    expect(resultadoExpirado(resultado, new Date("2099-01-01"))).toBe(false);
  });

  it("reconhece o resultado vencido", () => {
    const resultado = criarResultado(
      {},
      { provedor: "google", validadeDias: 1, agora: new Date("2026-12-12T10:00:00Z") },
    );
    expect(resultadoExpirado(resultado, new Date("2026-12-13T09:59:00Z"))).toBe(false);
    expect(resultadoExpirado(resultado, new Date("2026-12-13T10:00:01Z"))).toBe(true);
  });

  it("recusa objeto sem trilha de provedor", () => {
    expect(resultadoTemTrilha({ latitude: 1, longitude: 2 })).toBe(false);
    expect(resultadoTemTrilha({ provedor: "google" })).toBe(false);
  });

  it("o contrato cobre as seis operacoes", () => {
    const operacoes: Array<keyof ContratoDeProvedorDeMapa> = [
      "geocodificar",
      "validarEndereco",
      "rota",
      "matriz",
      "roteirizar",
      "mapaEstatico",
      "provedor",
    ];
    expect(operacoes).toHaveLength(7);
  });
});

describe("guarda de licenca", () => {
  it("recusa dado do Google em mapa de outro provedor", () => {
    const veredito = podeDesenharNoMapa({ provedor: "google" }, "mapbox");
    expect(veredito.recusado).toBe(true);
    if (veredito.recusado) expect(veredito.motivo).toContain("Google Maps Platform");
    expect(podeDesenharNoMapa({ provedor: "google" }, "openstreetmap").recusado).toBe(true);
  });

  it("permite dado do Google no mapa do Google", () => {
    expect(podeDesenharNoMapa({ provedor: "google" }, "google").recusado).toBe(false);
  });

  it("permite Mapbox e OSM em qualquer mapa", () => {
    expect(podeDesenharNoMapa({ provedor: "mapbox" }, "google").recusado).toBe(false);
    expect(podeDesenharNoMapa({ provedor: "openstreetmap" }, "mapbox").recusado).toBe(false);
  });

  it("marca regeocodificacao ao entrar ou sair do Google", () => {
    expect(precisaRegeocodificar("google", "mapbox")).toBe(true);
    expect(precisaRegeocodificar("mapbox", "google")).toBe(true);
    expect(precisaRegeocodificar("mapbox", "openstreetmap")).toBe(false);
    expect(precisaRegeocodificar("google", "google")).toBe(false);
  });
});
