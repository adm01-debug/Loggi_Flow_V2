import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  escreverValorJson,
  lerValorJson,
  useParametrosDeNegocio,
  useSalvarParametroDeNegocio,
} from "./useParametrosDeNegocio";

/**
 * Medido em 2026-12-17: `business_rules_config` ficou sem leitor quando
 * `IntegracaoBitrix.tsx` e a edge `bitrix24-integration` saíram do repo. Estes
 * testes fecham a leitura e a escrita, e protegem a regra que mais importa: o
 * valor é `jsonb`, então `24` e `"24"` são coisas diferentes e a tela não pode
 * adivinhar qual delas quem edita quis.
 */

const estado = vi.hoisted(() => ({
  updates: [] as { payload: Record<string, unknown>; key: string }[],
  erroUpdate: null as { message: string } | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: () => Chain;
    order: () => Chain;
    limit: () => Chain;
    eq: (coluna: string, valor: string) => Promise<{ error: unknown }>;
    then: (aceitar: (valor: unknown) => unknown) => Promise<unknown>;
  }
  const criarChain = (payload?: Record<string, unknown>): Chain => {
    const chain: Chain = {
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      eq: (_coluna, valor) => {
        estado.updates.push({ payload: payload ?? {}, key: valor });
        return Promise.resolve({ error: estado.erroUpdate });
      },
      then: (aceitar) =>
        Promise.resolve(
          aceitar({
            data: [
              {
                key: "OTIF_THRESHOLD_PERCENT",
                value: "95",
                description: "Meta mínima de OTIF (%)",
                updated_at: "2026-12-17T01:00:00Z",
                updated_by: null,
              },
            ],
            error: null,
          }),
        ) as Promise<unknown>,
    };
    return chain;
  };
  return {
    supabase: {
      from: () => ({
        select: () => criarChain(),
        update: (payload: Record<string, unknown>) => criarChain(payload),
      }),
      auth: {
        getUser: () =>
          Promise.resolve({ data: { user: { id: "u-admin" } }, error: null }),
      },
    },
  };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

beforeEach(() => {
  estado.updates = [];
  estado.erroUpdate = null;
});

describe("lerValorJson", () => {
  it("distingue número de string, porque a coluna é jsonb", () => {
    expect(lerValorJson("24")).toEqual({ ok: true, valor: 24 });
    expect(lerValorJson('"24"')).toEqual({ ok: true, valor: "24" });
  });

  it("aceita objeto e lista", () => {
    expect(lerValorJson('{"a":1}')).toEqual({ ok: true, valor: { a: 1 } });
    expect(lerValorJson("[1,2]")).toEqual({ ok: true, valor: [1, 2] });
  });

  it("recusa texto solto e vazio", () => {
    const solto = lerValorJson("vinte e quatro");
    expect(solto.ok).toBe(false);
    const vazio = lerValorJson("   ");
    expect(vazio.ok).toBe(false);
    if (!vazio.ok) expect(vazio.erro).toMatch(/não pode ficar vazio/);
  });
});

describe("escreverValorJson", () => {
  it("devolve o valor formatado para o campo", () => {
    expect(escreverValorJson("95")).toBe('"95"');
    expect(escreverValorJson({ a: 1 })).toBe('{\n  "a": 1\n}');
  });
});

describe("useParametrosDeNegocio", () => {
  it("lê os parâmetros com descrição e data", async () => {
    const { result } = renderHookWithQuery(() => useParametrosDeNegocio());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      {
        key: "OTIF_THRESHOLD_PERCENT",
        value: "95",
        descricao: "Meta mínima de OTIF (%)",
        atualizadoEm: "2026-12-17T01:00:00Z",
        atualizadoPor: null,
      },
    ]);
  });
});

describe("useSalvarParametroDeNegocio", () => {
  it("grava valor, descrição e quem alterou", async () => {
    const { result } = renderHookWithQuery(() => useSalvarParametroDeNegocio());

    result.current.mutate({
      key: "OTIF_THRESHOLD_PERCENT",
      value: "97",
      descricao: "Meta nova",
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.updates).toHaveLength(1);
    expect(estado.updates[0].key).toBe("OTIF_THRESHOLD_PERCENT");
    expect(estado.updates[0].payload).toMatchObject({
      value: "97",
      description: "Meta nova",
      updated_by: "u-admin",
    });
  });

  it("erro do banco vira falha da mutação, não sucesso silencioso", async () => {
    estado.erroUpdate = {
      message: "new row violates row-level security policy",
    };
    const { result } = renderHookWithQuery(() => useSalvarParametroDeNegocio());

    result.current.mutate({ key: "X", value: 1, descricao: null });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
