/**
 * Etapas 058 e 059 — fim do rastreio e extravio total.
 *
 * 058: frete encerrado (entregue, finalizado, devolvido, cancelado) não volta a
 * ser consultado — cada consulta a mais gasta cota da RTE sem chance de mudar
 * nada na operação.
 *
 * 059: a RTE esconde extravio total quando a consulta é feita como portal do
 * cliente. O sync precisa consultar com `isCustomerPortal: false`, e extravio,
 * avaria ou devolução têm que virar alerta crítico em vez de ocorrência comum.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACAO_OCORRENCIA_CRITICA,
  isCritico,
} from "../../supabase/functions/_shared/rodonaves-tracking";

const EDGE = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

function blocoSyncTracking(): string {
  const inicio = EDGE.indexOf('case "sync-tracking":');
  return EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
}

describe("etapa 058 — fim do rastreio", () => {
  it("deixa de consultar entregue, finalizado, devolvido e cancelado", () => {
    const bloco = blocoSyncTracking();
    for (const status of ["entregue", "finalizado", "devolvido", "cancelado"]) {
      expect(bloco).toContain(`"${status}"`);
    }
    expect(bloco).toMatch(/\.not\(\s*"status",\s*"in"/);
  });
});

describe("etapa 059 — extravio total", () => {
  it("o sync consulta a RTE fora do portal do cliente", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("isCustomerPortal: false");
    expect(bloco).not.toContain("params.isCustomerPortal");
  });

  it("a ação de rastreio ignora o isCustomerPortal pedido pelo chamador", () => {
    const inicio = EDGE.indexOf('case "track":');
    const bloco = EDGE.slice(inicio, EDGE.indexOf("break;", inicio));
    expect(bloco).toContain("isCustomerPortal: false");
    expect(bloco).not.toContain("params.isCustomerPortal");
  });

  it("considera crítico extravio, avaria e devolução", () => {
    expect(isCritico("extravio")).toBe(true);
    expect(isCritico("avaria")).toBe(true);
    expect(isCritico("devolucao")).toBe(true);
  });

  it("não trata tentativa comum como crítica", () => {
    expect(isCritico("tentativa")).toBe(false);
    expect(isCritico("estabelecimento_fechado")).toBe(false);
    expect(isCritico(null)).toBe(false);
    expect(isCritico(undefined)).toBe(false);
  });

  it("marca a ocorrência e cria aviso interno no mesmo marco", () => {
    const bloco = blocoSyncTracking();
    expect(bloco).toContain("ACAO_OCORRENCIA_CRITICA");
    expect(bloco).toContain('from("notificacoes_envio")');
    expect(bloco).toContain('canal: "interna"');
    expect(bloco).toContain("23505");
  });

  it("mantém o texto do alerta curto e acionável", () => {
    expect(ACAO_OCORRENCIA_CRITICA).toContain("ALERTA CRÍTICO");
    expect(ACAO_OCORRENCIA_CRITICA.length).toBeLessThan(80);
  });
});
