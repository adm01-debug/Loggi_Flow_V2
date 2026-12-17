import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  lerFreteEmReais,
  useApurarFreteFinal,
  useFreteApurado,
} from "./useApurarFreteFinal";

/**
 * Medido em 2026-12-17: `loggi_apurar_frete_final` existia no banco sem nenhum
 * chamador, então `entregas.valor_frete` nunca era escrito pelo app. Estes
 * testes fecham a leitura do estado da apuração, a validação do valor digitado
 * e o contrato dos argumentos da RPC — errar o nome de um argumento aqui só
 * apareceria em produção.
 */

const estado = vi.hoisted(() => ({
  rpcs: [] as { nome: string; args: Record<string, unknown> }[],
  erroRpc: null as { message: string } | null,
  linha: {
    valor_frete: 250.5,
    frete_estimado: 220,
    frete_final_apurado_em: "2026-12-16T10:00:00Z",
  } as Record<string, unknown> | null,
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: () => Chain;
    eq: () => Chain;
    maybeSingle: () => Promise<{ data: unknown; error: unknown }>;
  }
  const criarChain = (): Chain => {
    const chain: Chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: () =>
        Promise.resolve({ data: estado.linha, error: null as unknown }),
    };
    return chain;
  };
  return {
    supabase: {
      from: () => criarChain(),
      rpc: (nome: string, args: Record<string, unknown>) => {
        estado.rpcs.push({ nome, args });
        return Promise.resolve({ data: true, error: estado.erroRpc });
      },
    },
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  estado.rpcs = [];
  estado.erroRpc = null;
  estado.linha = {
    valor_frete: 250.5,
    frete_estimado: 220,
    frete_final_apurado_em: "2026-12-16T10:00:00Z",
  };
});

describe("lerFreteEmReais", () => {
  it("aceita ponto e vírgula como separador decimal", () => {
    expect(lerFreteEmReais("1234.56")).toEqual({ ok: true, valor: 1234.56 });
    expect(lerFreteEmReais("1.234,56")).toEqual({ ok: true, valor: 1234.56 });
    expect(lerFreteEmReais(" 90 ")).toEqual({ ok: true, valor: 90 });
  });

  it("recusa vazio, texto e negativo", () => {
    expect(lerFreteEmReais("")).toMatchObject({ ok: false });
    expect(lerFreteEmReais("abc")).toMatchObject({ ok: false });
    expect(lerFreteEmReais("-10")).toMatchObject({ ok: false });
  });
});

describe("useFreteApurado", () => {
  it("devolve estimado, cobrado e o carimbo da apuração", async () => {
    const { result } = renderHookWithQuery(() => useFreteApurado("e1"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      valorFrete: 250.5,
      freteEstimado: 220,
      apuradoEm: "2026-12-16T10:00:00Z",
    });
  });

  it("entrega sem apuração devolve nulos em vez de quebrar", async () => {
    estado.linha = null;
    const { result } = renderHookWithQuery(() => useFreteApurado("e2"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      valorFrete: null,
      freteEstimado: null,
      apuradoEm: null,
    });
  });
});

describe("useApurarFreteFinal", () => {
  it("chama a RPC com os nomes de argumento do banco", async () => {
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({
      entregaId: "e1",
      freteReal: 300,
      freteEstimado: 220,
    });
    await waitFor(() => expect(estado.rpcs).toHaveLength(1));
    expect(estado.rpcs[0]).toEqual({
      nome: "loggi_apurar_frete_final",
      args: { p_entrega_id: "e1", p_frete_real: 300, p_frete_estimado: 220 },
    });
  });

  it("sem estimado, omite o argumento para o default da RPC valer", async () => {
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({ entregaId: "e1", freteReal: 300 });
    await waitFor(() => expect(estado.rpcs).toHaveLength(1));
    expect(estado.rpcs[0].args).toEqual({
      p_entrega_id: "e1",
      p_frete_real: 300,
    });
  });

  it("erro da RPC vira falha da mutation", async () => {
    estado.erroRpc = { message: "frete_real_invalido: -1" };
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({ entregaId: "e1", freteReal: 1 });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
