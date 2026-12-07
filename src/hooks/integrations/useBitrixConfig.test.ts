import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  existente: null as { id: string; field_mapping: unknown } | null,
  update: vi.fn(),
  insert: vi.fn(),
  eq: vi.fn(),
  resultadoUpdate: { error: null, count: 1 } as {
    error: Error | null;
    count: number | null;
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  const leitura: Record<string, unknown> = {};
  for (const k of ["select", "order", "limit"]) leitura[k] = () => leitura;
  leitura.maybeSingle = () =>
    Promise.resolve({ data: m.existente, error: null });
  m.update.mockImplementation(() => ({ eq: m.eq }));
  m.eq.mockImplementation(() => Promise.resolve(m.resultadoUpdate));
  m.insert.mockResolvedValue({ error: null });
  return {
    supabase: {
      from: () => ({ ...leitura, update: m.update, insert: m.insert }),
    },
  };
});

import { lerMapeamentoAtual, salvarConfigBitrix } from "./useBitrixConfig";

describe("salvarConfigBitrix", () => {
  beforeEach(() => {
    m.update.mockClear();
    m.insert.mockClear();
    m.eq.mockClear();
    m.resultadoUpdate = { error: null, count: 1 };
  });

  it("atualiza pela id quando ja existe linha (nao duplica)", async () => {
    m.existente = { id: "abc", field_mapping: {} };
    await salvarConfigBitrix({ webhook_url: "https://x" });
    expect(m.insert).not.toHaveBeenCalled();
    expect(m.update).toHaveBeenCalledWith(
      { webhook_url: "https://x", is_active: true },
      { count: "exact" },
    );
    expect(m.eq).toHaveBeenCalledWith("id", "abc");
  });

  it("insere so quando nao ha linha", async () => {
    m.existente = null;
    await salvarConfigBitrix({ field_mapping: { owner_id: 5 } });
    expect(m.update).not.toHaveBeenCalled();
    expect(m.insert).toHaveBeenCalledWith({ field_mapping: { owner_id: 5 } });
  });

  it("falha quando o RLS filtra e zero linhas sao gravadas", async () => {
    m.existente = { id: "abc", field_mapping: {} };
    m.resultadoUpdate = { error: null, count: 0 };
    await expect(salvarConfigBitrix({ webhook_url: "u" })).rejects.toThrow(
      /nada foi alterado/,
    );
  });

  it("lerMapeamentoAtual devolve o jsonb da linha", async () => {
    m.existente = { id: "abc", field_mapping: { owner_id: 9 } };
    await expect(lerMapeamentoAtual()).resolves.toEqual({ owner_id: 9 });
  });
});
