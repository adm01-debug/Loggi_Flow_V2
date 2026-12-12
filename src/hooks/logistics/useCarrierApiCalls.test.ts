import { describe, expect, it } from "vitest";
import {
  JANELA_DE_FALHAS_MS,
  resumirPorTransportadora,
  type ChamadaRegistrada,
} from "./useCarrierApiCalls";

const AGORA = Date.parse("2026-12-11T22:00:00.000Z");

function chamada(
  carrier: string,
  minutosAtras: number,
  ok: boolean,
  operation = "quote",
  error_code: string | null = null,
): ChamadaRegistrada {
  return {
    carrier,
    operation,
    ok,
    error_code,
    error_message: ok ? null : `falha em ${operation}`,
    created_at: new Date(AGORA - minutosAtras * 60_000).toISOString(),
  };
}

describe("resumirPorTransportadora", () => {
  it("conta só as chamadas das últimas 24h e ignora o resto", () => {
    const resumo = resumirPorTransportadora(
      [
        chamada("rodonaves", 1, true),
        chamada("rodonaves", 10, false, "tracking", "CARRIER_404"),
        chamada("rodonaves", 60, true),
        chamada("rodonaves", 60 * 26, true),
      ],
      AGORA,
    );

    expect(resumo.rodonaves.total24h).toBe(3);
    expect(resumo.rodonaves.falhas24h).toBe(1);
    expect(resumo.rodonaves.ultimaEm).toBe(
      new Date(AGORA - 60_000).toISOString(),
    );
  });

  it("guarda a falha mais recente dentro da janela", () => {
    const resumo = resumirPorTransportadora(
      [
        chamada("melhor-envio", 5, false, "quote", "TIMEOUT"),
        chamada("melhor-envio", 30, false, "tracking", "CARRIER_500"),
        chamada("melhor-envio", 40, true),
      ],
      AGORA,
    );

    expect(resumo["melhor-envio"].ultimaFalha).toEqual({
      operation: "quote",
      errorCode: "TIMEOUT",
      errorMessage: "falha em quote",
      createdAt: new Date(AGORA - 5 * 60_000).toISOString(),
    });
  });

  it("não inventa falha quando tudo deu certo", () => {
    const resumo = resumirPorTransportadora([chamada("lalamove", 3, true)], AGORA);

    expect(resumo.lalamove.falhas24h).toBe(0);
    expect(resumo.lalamove.ultimaFalha).toBeNull();
  });

  it("separa por transportadora e descarta registro sem carrier", () => {
    const resumo = resumirPorTransportadora(
      [
        chamada("rodonaves", 2, true),
        chamada("braspress", 2, false, "quote", "CARRIER_401"),
        chamada("", 2, true),
      ],
      AGORA,
    );

    expect(Object.keys(resumo).sort()).toEqual(["braspress", "rodonaves"]);
    expect(resumo.braspress.falhas24h).toBe(1);
    expect(resumo.rodonaves.falhas24h).toBe(0);
  });

  it("devolve objeto vazio sem chamadas", () => {
    expect(resumirPorTransportadora([], AGORA)).toEqual({});
  });

  it("mantém a janela em 24h", () => {
    expect(JANELA_DE_FALHAS_MS).toBe(86_400_000);
  });
});