import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor, act } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  validarRegraGeo,
  useGeoBlockingRules,
  useGeoBlockingRuleMutations,
  type GeoBlockingRuleInput,
} from "./useGeoBlockingRules";

interface Chamada {
  op: string;
  payload?: unknown;
  opts?: unknown;
  eq?: [string, string];
}

const estado = vi.hoisted(() => ({
  linhas: [] as unknown[],
  erro: null as { message: string } | null,
  count: 1 as number | null,
  chamadas: [] as Array<{
    op: string;
    payload?: unknown;
    opts?: unknown;
    eq?: [string, string];
  }>,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u1" } }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const criar = (op: string, payload?: unknown, opts?: unknown) => {
    const reg: Chamada = { op, payload, opts };
    estado.chamadas.push(reg);
    const chain: Record<string, unknown> = {};
    chain.order = () => chain;
    chain.eq = (c: string, v: string) => {
      reg.eq = [c, v];
      return chain;
    };
    chain.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      Promise.resolve({
        data: estado.linhas,
        error: estado.erro,
        count: estado.count,
      }).then(ok, ko);
    return chain;
  };
  return {
    supabase: {
      from: () => ({
        select: () => criar("select"),
        insert: (p: unknown) => criar("insert", p),
        update: (p: unknown, o: unknown) => criar("update", p, o),
        delete: (o: unknown) => criar("delete", undefined, o),
      }),
    },
  };
});

const valido: GeoBlockingRuleInput = {
  country_code: "br",
  country_name: " Brasil ",
  rule_type: "block",
  description: "  motivo ",
  is_active: true,
};

beforeEach(() => {
  estado.linhas = [];
  estado.erro = null;
  estado.count = 1;
  estado.chamadas = [];
});

describe("validarRegraGeo", () => {
  it("aceita regra válida", () => expect(validarRegraGeo(valido)).toBeNull());
  it("recusa código que não tem 2 letras", () => {
    expect(validarRegraGeo({ ...valido, country_code: "B" })).toMatch(
      /2 letras/,
    );
    expect(validarRegraGeo({ ...valido, country_code: "B1" })).toMatch(
      /2 letras/,
    );
  });
  it("recusa nome vazio, tipo inválido e descrição longa", () => {
    expect(validarRegraGeo({ ...valido, country_name: " " })).toMatch(/nome/);
    expect(validarRegraGeo({ ...valido, rule_type: "x" as never })).toMatch(
      /tipo/,
    );
    expect(
      validarRegraGeo({ ...valido, description: "a".repeat(301) }),
    ).toMatch(/300/);
  });
});

describe("useGeoBlockingRules", () => {
  it("lista as regras", async () => {
    estado.linhas = [{ id: "1" }];
    const { result } = renderHookWithQuery(() => useGeoBlockingRules());
    await waitFor(() => expect(result.current.data).toEqual([{ id: "1" }]));
  });
  it("expõe o erro da consulta", async () => {
    estado.erro = { message: "falhou" };
    const { result } = renderHookWithQuery(() => useGeoBlockingRules());
    await waitFor(() => expect(result.current.error).toBeTruthy());
  });
});

describe("useGeoBlockingRuleMutations", () => {
  it("cria normalizando o payload e gravando created_by", async () => {
    const { result } = renderHookWithQuery(() => useGeoBlockingRuleMutations());
    await act(() => result.current.criar.mutateAsync(valido));
    expect(estado.chamadas[0]).toMatchObject({
      op: "insert",
      payload: {
        country_code: "BR",
        country_name: "Brasil",
        description: "motivo",
        created_by: "u1",
      },
    });
  });
  it("não grava quando a validação falha", async () => {
    const { result } = renderHookWithQuery(() => useGeoBlockingRuleMutations());
    await expect(
      act(() =>
        result.current.criar.mutateAsync({ ...valido, country_code: "" }),
      ),
    ).rejects.toThrow(/2 letras/);
    expect(estado.chamadas).toHaveLength(0);
  });
  it("edita com count exact e falha com zero linhas (RLS)", async () => {
    const { result } = renderHookWithQuery(() => useGeoBlockingRuleMutations());
    await act(() =>
      result.current.editar.mutateAsync({ id: "r1", input: valido }),
    );
    expect(estado.chamadas[0]).toMatchObject({
      op: "update",
      opts: { count: "exact" },
      eq: ["id", "r1"],
    });
    estado.count = 0;
    await expect(
      act(() => result.current.editar.mutateAsync({ id: "r1", input: valido })),
    ).rejects.toThrow(/nada foi alterado/);
  });
  it("alterna status com count exact e falha com zero linhas", async () => {
    const { result } = renderHookWithQuery(() => useGeoBlockingRuleMutations());
    await act(() =>
      result.current.alternar.mutateAsync({ id: "r1", isActive: false }),
    );
    expect(estado.chamadas[0]).toMatchObject({
      op: "update",
      payload: { is_active: false },
      opts: { count: "exact" },
    });
    estado.count = 0;
    await expect(
      act(() =>
        result.current.alternar.mutateAsync({ id: "r1", isActive: true }),
      ),
    ).rejects.toThrow(/nada foi alterado/);
  });
  it("exclui com count exact e falha com zero linhas", async () => {
    const { result } = renderHookWithQuery(() => useGeoBlockingRuleMutations());
    await act(() => result.current.excluir.mutateAsync("r1"));
    expect(estado.chamadas[0]).toMatchObject({
      op: "delete",
      opts: { count: "exact" },
      eq: ["id", "r1"],
    });
    estado.count = 0;
    await expect(
      act(() => result.current.excluir.mutateAsync("r1")),
    ).rejects.toThrow(/nada foi alterado/);
  });
});
