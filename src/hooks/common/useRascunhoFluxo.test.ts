import { beforeEach, describe, expect, it } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  descartarRascunho,
  lerRascunho,
  limparRascunhosDeFluxo,
  salvarRascunho,
  useRascunhoFluxo,
} from "./useRascunhoFluxo";

const DIA = 24 * 60 * 60 * 1000;

describe("useRascunhoFluxo (etapas 090-093)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("guarda e devolve o rascunho do usuario logado", () => {
    salvarRascunho("cotacao", "u1", { origemCep: "01310-100" });
    expect(lerRascunho<{ origemCep: string }>("cotacao", "u1")?.dados).toEqual({
      origemCep: "01310-100",
    });
  });

  it("nao mistura rascunho de usuarios diferentes", () => {
    salvarRascunho("cotacao", "u1", { peso: "10" });
    expect(lerRascunho("cotacao", "u2")).toBeNull();
  });

  it("descarta o rascunho velho em vez de retomar dado vencido", () => {
    localStorage.setItem(
      "logiflow:rascunho:cotacao:u1",
      JSON.stringify({ dados: { peso: "10" }, atualizadoEm: new Date(Date.now() - 30 * DIA).toISOString() }),
    );
    expect(lerRascunho("cotacao", "u1", 7)).toBeNull();
    expect(localStorage.getItem("logiflow:rascunho:cotacao:u1")).toBeNull();
  });

  it("o logout apaga todos os rascunhos de fluxo", () => {
    salvarRascunho("cotacao", "u1", { peso: "1" });
    salvarRascunho("coleta", "u1", { volumes: "2" });
    limparRascunhosDeFluxo();
    expect(Object.keys(localStorage).filter((k) => k.startsWith("logiflow:rascunho:"))).toEqual([]);
  });

  it("a retomada e explicita: o rascunho so aparece ate o operador escolher", () => {
    salvarRascunho("cotacao", "u1", { peso: "10" });
    const { result } = renderHook(() => useRascunhoFluxo<{ peso: string }>({ chave: "cotacao", usuarioId: "u1" }));

    expect(result.current.pendente?.dados.peso).toBe("10");

    act(() => result.current.continuar());
    expect(result.current.pendente).toBeNull();

    descartarRascunho("cotacao", "u1");
    expect(lerRascunho("cotacao", "u1")).toBeNull();
  });

  it("comecar de novo apaga o rascunho e nao o oferece outra vez", () => {
    salvarRascunho("cotacao", "u1", { peso: "10" });
    const { result } = renderHook(() => useRascunhoFluxo<{ peso: string }>({ chave: "cotacao", usuarioId: "u1" }));

    act(() => result.current.comecarDeNovo());
    expect(result.current.pendente).toBeNull();
    expect(lerRascunho("cotacao", "u1")).toBeNull();
  });
});