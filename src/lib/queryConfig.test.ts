import { describe, expect, it } from "vitest";
import { QUERY_REFETCH_INTERVAL, QUERY_STALE_TIME } from "@/lib/queryConfig";

// Ficha 01-10: as duas tabelas de constantes são o contrato de cache de todo
// hook de dados e não tinham nenhum teste. O que importa aqui não é o número em
// si, é a ordem entre eles: dado "realtime" não pode ficar em cache mais tempo
// que dado estático, senão a tela de rastreio mostra posição velha.
describe("QUERY_STALE_TIME", () => {
  it("vai do mais volátil ao mais estável, sem inversão", () => {
    const ordem = [
      QUERY_STALE_TIME.REALTIME,
      QUERY_STALE_TIME.DYNAMIC,
      QUERY_STALE_TIME.DASHBOARD,
      QUERY_STALE_TIME.USER,
      QUERY_STALE_TIME.SEMI_STATIC,
      QUERY_STALE_TIME.STATIC,
    ];
    for (let i = 1; i < ordem.length; i += 1) {
      expect(ordem[i], `posição ${i}`).toBeGreaterThanOrEqual(ordem[i - 1]);
    }
  });

  it("todos os valores são milissegundos positivos", () => {
    for (const [nome, ms] of Object.entries(QUERY_STALE_TIME)) {
      expect(ms, nome).toBeGreaterThan(0);
      expect(Number.isInteger(ms), nome).toBe(true);
    }
  });

  it("nenhum staleTime passa de 5 minutos (dado logístico envelhece)", () => {
    for (const [nome, ms] of Object.entries(QUERY_STALE_TIME)) {
      expect(ms, nome).toBeLessThanOrEqual(5 * 60 * 1000);
    }
  });

  it("busca e dado dinâmico compartilham o mesmo tempo (30s)", () => {
    expect(QUERY_STALE_TIME.SEARCH).toBe(QUERY_STALE_TIME.DYNAMIC);
    expect(QUERY_STALE_TIME.DYNAMIC).toBe(30 * 1000);
  });
});

describe("QUERY_REFETCH_INTERVAL", () => {
  it("o refetch automático é sempre mais lento que o staleTime do mesmo dado", () => {
    // Refetch mais rápido que o staleTime gasta rede sem mudar nada na tela.
    expect(QUERY_REFETCH_INTERVAL.DASHBOARD).toBeGreaterThan(
      QUERY_STALE_TIME.DASHBOARD,
    );
    expect(QUERY_REFETCH_INTERVAL.NOTIFICATIONS).toBeGreaterThanOrEqual(
      QUERY_STALE_TIME.DYNAMIC,
    );
  });

  it("nenhum intervalo é menor que 30s (custo de requisição)", () => {
    for (const [nome, ms] of Object.entries(QUERY_REFETCH_INTERVAL)) {
      expect(ms, nome).toBeGreaterThanOrEqual(30 * 1000);
    }
  });
});
