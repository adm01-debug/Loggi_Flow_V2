import { describe, it, expect, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderHookWithQuery } from "@/test/renderWithQuery";
import {
  useContractHealth,
  mapearResumo,
  primeiroErro,
} from "./useContractHealth";

/**
 * `contract_test_logs` recebia a validação de contrato de seis integrações e nenhuma
 * tela a lia. O que estes testes travam: a separação entre rejeição real e a sonda de
 * segurança do repo (1512 linhas em produção, todas da sonda), o `access denied` que
 * chega como erro — nunca como lista vazia tranquilizadora — e o formato dos números.
 */

const rpc = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc },
}));

const linha = (extra: Record<string, unknown> = {}) => ({
  integracao: "lalamove-webhook",
  total: 10,
  invalidos: 0,
  sonda_legado: 0,
  latencia_media_ms: "0.1",
  ultimo_em: "2026-11-22T17:24:33Z",
  ultimo_erro: null,
  ...extra,
});

describe("mapearResumo", () => {
  it("sem rejeição → situação ok", () => {
    const r = mapearResumo(linha());
    expect(r.situacao).toBe("ok");
    expect(r.invalidosReais).toBe(0);
  });

  it("rejeição de parceiro → alerta, com o número real", () => {
    const r = mapearResumo(linha({ invalidos: 5, sonda_legado: 2 }));
    expect(r.situacao).toBe("alerta");
    expect(r.invalidosReais).toBe(3);
    expect(r.sondaLegado).toBe(2);
  });

  it("o caso medido em produção: 1512 inválidos, todos da sonda → ruído, não alarme", () => {
    const r = mapearResumo(
      linha({ total: 1512, invalidos: 1512, sonda_legado: 1512 }),
    );
    expect(r.situacao).toBe("ruido");
    expect(r.invalidosReais).toBe(0);
  });

  it("sonda maior que inválidos (dado inconsistente) nunca gera negativo", () => {
    const r = mapearResumo(linha({ invalidos: 1, sonda_legado: 9 }));
    expect(r.invalidosReais).toBe(0);
    expect(r.sondaLegado).toBe(1);
  });

  it("bigint como string e latência nula viram número/null", () => {
    const r = mapearResumo(
      linha({ total: "1512", invalidos: "3", latencia_media_ms: null }),
    );
    expect(r.total).toBe(1512);
    expect(r.invalidos).toBe(3);
    expect(r.latenciaMediaMs).toBeNull();
  });
});

describe("primeiroErro", () => {
  it("extrai a primeira mensagem do jsonb", () => {
    expect(
      primeiroErro('["eventType: eventType is required", "outro: x"]'),
    ).toBe("eventType: eventType is required");
  });
  it("texto que não é JSON segue como veio; nulo segue nulo", () => {
    expect(primeiroErro("erro solto")).toBe("erro solto");
    expect(primeiroErro(null)).toBeNull();
  });
});

describe("useContractHealth", () => {
  beforeEach(() => rpc.mockReset());

  it("chama a RPC com a janela de dias e mapeia as linhas", async () => {
    rpc.mockResolvedValue({ data: [linha({ invalidos: 1 })], error: null });
    const { result } = renderHookWithQuery(() => useContractHealth(30));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpc).toHaveBeenCalledWith("contract_health_summary", { p_dias: 30 });
    expect(result.current.data?.[0].situacao).toBe("alerta");
  });

  it("access denied (usuário não admin) chega como erro, não como lista vazia", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "access denied: admin role required" },
    });
    const { result } = renderHookWithQuery(() => useContractHealth());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it("nunca devolve payload nem hash, mesmo que a RPC devolvesse", async () => {
    rpc.mockResolvedValue({
      data: [
        linha({ payload: { recebedor: "Maria Souza" }, payload_hash: "abc" }),
      ],
      error: null,
    });
    const { result } = renderHookWithQuery(() => useContractHealth());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const texto = JSON.stringify(result.current.data);
    expect(texto).not.toContain("Maria Souza");
    expect(texto).not.toContain("abc");
  });
});
