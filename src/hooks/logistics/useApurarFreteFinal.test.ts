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
 * chamador, então `entregas.valor_frete` nunca era escrito pelo app. E o EXECUTE
 * dela é só para `service_role`, então a escrita passa pela edge
 * `frete-final-apurar`. Estes testes fecham a leitura do estado da apuração, a
 * validação do valor digitado e o corpo mandado para a edge — errar o nome de um
 * campo aqui só apareceria em produção.
 */

const estado = vi.hoisted(() => ({
  invocacoes: [] as { nome: string; body: Record<string, unknown> }[],
  resposta: { success: true } as { success: boolean; error?: string },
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
      functions: {
        invoke: (nome: string, opcoes: { body: Record<string, unknown> }) => {
          estado.invocacoes.push({ nome, body: opcoes.body });
          return Promise.resolve({ data: estado.resposta, error: null });
        },
      },
    },
  };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  estado.invocacoes = [];
  estado.resposta = { success: true };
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
    expect(lerFreteEmReais("1.500")).toEqual({ ok: true, valor: 1500 });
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
  it("chama a edge frete-final-apurar com os campos que ela valida", async () => {
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({
      entregaId: "e1",
      freteReal: 300,
      freteEstimado: 220,
    });
    await waitFor(() => expect(estado.invocacoes).toHaveLength(1));
    expect(estado.invocacoes[0]).toEqual({
      nome: "frete-final-apurar",
      body: { entrega_id: "e1", frete_real: 300, frete_estimado: 220 },
    });
  });

  it("sem estimado, manda nulo para a edge omitir o argumento", async () => {
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({ entregaId: "e1", freteReal: 300 });
    await waitFor(() => expect(estado.invocacoes).toHaveLength(1));
    expect(estado.invocacoes[0].body).toEqual({
      entrega_id: "e1",
      frete_real: 300,
      frete_estimado: null,
    });
  });

  it("recusa da edge vira falha da mutation", async () => {
    estado.resposta = { success: false, error: "FRETE_REAL_INVALIDO" };
    const { result } = renderHookWithQuery(() => useApurarFreteFinal());
    result.current.mutate({ entregaId: "e1", freteReal: 1 });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as Error).message).toBe("FRETE_REAL_INVALIDO");
  });
});
