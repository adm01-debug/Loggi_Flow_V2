import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/resilience/CircuitBreaker", () => ({
  logisticsBreaker: { execute: (fn: () => Promise<unknown>) => fn() },
}));

import { BaseService } from "./BaseService";

const meta = { category: "cotacoes_frete", message: "Buscar cotacoes" };

const chamar = (operacao: () => PromiseLike<{ data: unknown; error: unknown }>) =>
  BaseService.call(operacao, meta);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("BaseService.call", () => {
  it("devolve o resultado quando a operacao nao tem erro", async () => {
    const resposta = { data: [{ id: "1" }], error: null };
    await expect(chamar(async () => resposta)).resolves.toBe(resposta);
  });

  it("propaga o erro do banco em vez de devolver data nula", async () => {
    const erro = { message: "permission denied", code: "42501" };
    await expect(chamar(async () => ({ data: null, error: erro }))).rejects.toBe(erro);
  });

  it("avisa quando a operacao passa de um segundo", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(Date, "now").mockReturnValueOnce(0).mockReturnValueOnce(1500);

    await chamar(async () => ({ data: null, error: null }));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("[Slow Query] cotacoes_frete"));
  });
});
