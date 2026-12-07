import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    success: (...a: unknown[]) => toastSuccess(...a),
    error: (...a: unknown[]) => toastError(...a),
  },
}));

import { montarLinkDaVisao, useCopiarLinkDaVisao } from "./useCopiarLinkDaVisao";

describe("montarLinkDaVisao (etapa 185)", () => {
  it("junta a origem com o caminho e os filtros", () => {
    expect(montarLinkDaVisao("https://app.promo.com", "/coletas?status=aberta&page=2")).toBe(
      "https://app.promo.com/coletas?status=aberta&page=2",
    );
  });

  it("nao duplica barra na origem nem falta com o caminho", () => {
    expect(montarLinkDaVisao("https://app.promo.com/", "clientes?q=acme")).toBe(
      "https://app.promo.com/clientes?q=acme",
    );
  });

  it("preserva localhost com porta", () => {
    expect(montarLinkDaVisao("http://localhost:8080", "/entregas")).toBe(
      "http://localhost:8080/entregas",
    );
  });
});

describe("useCopiarLinkDaVisao (etapa 185)", () => {
  const writeText = vi.fn();

  beforeEach(() => {
    toastSuccess.mockClear();
    toastError.mockClear();
    writeText.mockReset();
    window.history.replaceState({}, "", "/coletas?status=em_transito&page=3&sort=data");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
  });

  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("copia a URL com filtros, pagina e ordenacao", async () => {
    writeText.mockResolvedValue(undefined);
    const { result } = renderHook(() => useCopiarLinkDaVisao());

    let link: string | null = null;
    await act(async () => {
      link = await result.current.copiar();
    });

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/coletas?status=em_transito&page=3&sort=data`,
    );
    expect(link).toBe(`${window.location.origin}/coletas?status=em_transito&page=3&sort=data`);
    expect(result.current.copiado).toBe(true);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("avisa com o link quando o navegador nega a copia", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    const { result } = renderHook(() => useCopiarLinkDaVisao());

    let link: string | null = "x";
    await act(async () => {
      link = await result.current.copiar();
    });

    expect(link).toBeNull();
    expect(result.current.copiado).toBe(false);
    expect(toastError).toHaveBeenCalledWith(
      "Não foi possível copiar o link",
      expect.objectContaining({ description: expect.stringContaining("/coletas?status=em_transito") }),
    );
  });
});
