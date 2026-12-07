/**
 * Contrato do token OAuth da Rodonaves (etapa 009).
 *
 * O token vivia so na memoria do isolate (5 h de vida declarada, 25 min na
 * pratica no codigo antigo) — cada instancia nova pedia login de novo e nao
 * havia renovacao ao receber 401. Aqui ficam travados o TTL compartilhado,
 * o single-flight e a renovacao automatica.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TOKEN_TTL_SECONDS,
  chaveTokenGateway,
  validadeDoToken,
} from "../../supabase/functions/_shared/rodonaves-token.ts";

const edge = readFileSync(
  join(process.cwd(), "supabase/functions/rodonaves-api/index.ts"),
  "utf8",
);

describe("politica de token", () => {
  it("TTL de 4h50 (300 min menos 10 de folga)", () => {
    expect(TOKEN_TTL_SECONDS).toBe(17_400);
    expect(TOKEN_TTL_SECONDS / 60).toBe(290);
  });

  it("chave e por gateway, sem esquema nem barra final", () => {
    expect(chaveTokenGateway("https://tracking-apigateway.rte.com.br")).toBe(
      "rte:token:tracking-apigateway.rte.com.br",
    );
    expect(chaveTokenGateway("https://quotation-apigateway.rte.com.br/")).toBe(
      "rte:token:quotation-apigateway.rte.com.br",
    );
  });

  it("token com menos de 10 min restantes ja nao serve", () => {
    const agora = 1_000_000_000;
    expect(validadeDoToken(agora + 11 * 60_000, agora)).toBe(true);
    expect(validadeDoToken(agora + 9 * 60_000, agora)).toBe(false);
    expect(validadeDoToken(agora - 1, agora)).toBe(false);
    expect(validadeDoToken(Number.NaN, agora)).toBe(false);
  });
});

describe("gateway compartilha e renova o token", () => {
  it("grava no Redis com o TTL do modulo", () => {
    expect(edge).toMatch(
      /redis\.set\(chave, token, \{ ex: TOKEN_TTL_SECONDS \}\)/,
    );
  });

  it("le o token do Redis antes de logar", () => {
    const bloco = edge.slice(
      edge.indexOf("async function getToken("),
      edge.indexOf("// Helper: build query string"),
    );
    const leitura = bloco.indexOf("redis.get<string>(chave)");
    const login = bloco.indexOf("await pedeToken(gateway)");
    expect(leitura).toBeGreaterThan(-1);
    expect(login).toBeGreaterThan(leitura);
  });

  it("deduplica pedidos simultaneos (single-flight)", () => {
    const bloco = edge.slice(
      edge.indexOf("async function getToken("),
      edge.indexOf("// Helper: build query string"),
    );
    expect(bloco).toContain("const emVoo = tokenEmVoo.get(gateway)");
    expect(bloco).toContain("if (emVoo) return emVoo");
    expect(bloco).toContain("tokenEmVoo.set(gateway, pedido)");
  });

  it("esquece o token na memoria e no Redis", () => {
    const bloco = edge.slice(
      edge.indexOf("async function esqueceToken("),
      edge.indexOf("async function pedeToken("),
    );
    expect(bloco).toContain("delete tokenCache[gateway]");
    expect(bloco).toContain("redis.del(chaveTokenGateway(gateway))");
  });

  it("renova e repete uma vez em 401 no GET e na mutacao", () => {
    const get = edge.slice(
      edge.indexOf("async function apiGet("),
      edge.indexOf("async function apiMutate("),
    );
    const mutate = edge.slice(
      edge.indexOf("async function apiMutate("),
      edge.indexOf("R5 — FALLBACK DE ENDEREÇO"),
    );
    for (const bloco of [get, mutate]) {
      const renovacao = bloco.indexOf("res.status === 401");
      const limpeza = bloco.indexOf("await esqueceToken(gateway)");
      expect(renovacao).toBeGreaterThan(-1);
      expect(limpeza).toBeGreaterThan(renovacao);
    }
  });

  it("nao voltou a guardar token por 25 min", () => {
    expect(edge).not.toContain("25 * 60_000");
  });
});
