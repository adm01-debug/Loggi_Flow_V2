import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  mapearRegistro,
  rotuloOcr,
  rotuloUpload,
  useReceiptAudit,
  type LinhaComprovante,
} from "./useReceiptAudit";

const estado = vi.hoisted(() => ({
  isAdmin: true,
  eqs: [] as Array<[string, string]>,
  tabelas: [] as string[],
  linhas: [] as unknown[],
  erro: null as unknown,
  perfis: [] as unknown[],
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: estado.isAdmin }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const criar = (tabela: string) => {
    estado.tabelas.push(tabela);
    const chain: Record<string, unknown> = {};
    chain.select = () => chain;
    chain.order = () => chain;
    chain.limit = () => chain;
    chain.in = () => chain;
    chain.eq = (c: string, v: string) => {
      estado.eqs.push([c, v]);
      return chain;
    };
    chain.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      Promise.resolve(
        tabela === "profiles"
          ? { data: estado.perfis, error: null }
          : { data: estado.linhas, error: estado.erro },
      ).then(ok, ko);
    return chain;
  };
  return { supabase: { from: (t: string) => criar(t) } };
});

const linha = (over: Partial<LinhaComprovante> = {}): LinhaComprovante => ({
  id: "1",
  created_at: "2026-12-01T10:00:00Z",
  delivery_id: "e1",
  file_name: "canhoto.jpg",
  file_size: 2048,
  file_type: "image/jpeg",
  upload_status: "success",
  ocr_status: "pending",
  error_message: null,
  user_id: "u1",
  entregas: { numero_entrega: "ENT-9" },
  ...over,
});

beforeEach(() => {
  estado.isAdmin = true;
  estado.eqs = [];
  estado.tabelas = [];
  estado.linhas = [];
  estado.erro = null;
  estado.perfis = [];
});

describe("rótulos PT-BR", () => {
  it("traduz upload e OCR e mantém o valor desconhecido", () => {
    expect(rotuloUpload("success")).toBe("Enviado");
    expect(rotuloUpload("failed")).toBe("Falhou");
    expect(rotuloUpload("x")).toBe("x");
    expect(rotuloOcr("processed")).toBe("OCR concluído");
    expect(rotuloOcr(null)).toBe("—");
  });
});

describe("mapearRegistro", () => {
  it("marca falha por status ou por mensagem de erro", () => {
    expect(mapearRegistro(linha(), new Map()).falhou).toBe(false);
    expect(
      mapearRegistro(linha({ upload_status: "failed" }), new Map()).falhou,
    ).toBe(true);
    expect(
      mapearRegistro(linha({ error_message: "RLS" }), new Map()).falhou,
    ).toBe(true);
  });

  it("resolve nome do usuário e número da entrega, com null quando faltam", () => {
    const r = mapearRegistro(linha(), new Map([["u1", "Ana"]]));
    expect(r.usuario).toBe("Ana");
    expect(r.numeroEntrega).toBe("ENT-9");
    const s = mapearRegistro(
      linha({ user_id: null, entregas: null }),
      new Map(),
    );
    expect(s.usuario).toBeNull();
    expect(s.numeroEntrega).toBeNull();
  });
});

describe("useReceiptAudit", () => {
  it("lê a tabela, aplica filtro de falhas e junta o nome do perfil", async () => {
    estado.linhas = [linha({ upload_status: "failed", error_message: "x" })];
    estado.perfis = [{ id: "u1", full_name: "Ana", email: "a@x.com" }];
    const { result } = renderHookWithQuery(() => useReceiptAudit("falhas"));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.tabelas).toEqual(["delivery_receipt_audit", "profiles"]);
    expect(estado.eqs).toContainEqual(["upload_status", "failed"]);
    expect(result.current.data?.[0].usuario).toBe("Ana");
  });

  it("filtra por entrega e não consulta perfis sem usuário", async () => {
    estado.linhas = [linha({ user_id: null })];
    const { result } = renderHookWithQuery(() =>
      useReceiptAudit("todos", "e1"),
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(estado.eqs).toContainEqual(["delivery_id", "e1"]);
    expect(estado.tabelas).toEqual(["delivery_receipt_audit"]);
  });

  it("propaga erro de leitura", async () => {
    estado.erro = new Error("boom");
    const { result } = renderHookWithQuery(() => useReceiptAudit());
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("não consulta quando o usuário não é admin", () => {
    estado.isAdmin = false;
    renderHookWithQuery(() => useReceiptAudit());
    expect(estado.tabelas).toEqual([]);
  });
});
