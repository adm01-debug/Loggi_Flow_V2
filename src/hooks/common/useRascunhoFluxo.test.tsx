import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" } }),
}));

import { useRascunhoFluxo } from "./useRascunhoFluxo";
import { gravarRascunho, lerRascunho } from "@/lib/rascunhoFluxo";

interface Dados {
  origem: string;
  peso: string;
}

const vazio: Dados = { origem: "", peso: "" };
const preenchido: Dados = { origem: "SP", peso: "2" };
const temConteudo = (d: Dados) => d.origem !== "" || d.peso !== "";

function monta(aoRetomar = vi.fn()) {
  return renderHook(() =>
    useRascunhoFluxo<Dados>({
      fluxo: "cotacao",
      dados: preenchido,
      temConteudo,
      aoRetomar,
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("useRascunhoFluxo (etapas 090 e 093)", () => {
  it("nao restaura o rascunho sozinho", async () => {
    gravarRascunho<Dados>("cotacao", "u-1", preenchido);
    const aoRetomar = vi.fn();
    const { result } = monta(aoRetomar);
    await waitFor(() => expect(result.current.pendente).not.toBeNull());
    expect(aoRetomar).not.toHaveBeenCalled();
    expect(result.current.pendente?.dados).toEqual(preenchido);
  });

  it("continuar aplica o rascunho uma vez e fecha o aviso", async () => {
    gravarRascunho<Dados>("cotacao", "u-1", preenchido);
    const aoRetomar = vi.fn();
    const { result } = monta(aoRetomar);
    await waitFor(() => expect(result.current.pendente).not.toBeNull());
    act(() => result.current.continuar());
    expect(aoRetomar).toHaveBeenCalledWith(preenchido);
    expect(result.current.pendente).toBeNull();
  });

  it("comecar de novo apaga o rascunho guardado", async () => {
    gravarRascunho<Dados>("cotacao", "u-1", preenchido);
    const { result } = monta();
    await waitFor(() => expect(result.current.pendente).not.toBeNull());
    act(() => result.current.comecarDeNovo());
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
    expect(result.current.pendente).toBeNull();
  });

  it("salva o preenchimento depois do atraso", () => {
    vi.useFakeTimers();
    monta();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(lerRascunho<Dados>("cotacao", "u-1")?.dados).toEqual(preenchido);
  });

  it("fluxo entregue apaga o rascunho", () => {
    vi.useFakeTimers();
    gravarRascunho<Dados>("cotacao", "u-1", preenchido);
    const { result } = monta();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.concluir());
    expect(lerRascunho<Dados>("cotacao", "u-1")).toBeNull();
  });
});
