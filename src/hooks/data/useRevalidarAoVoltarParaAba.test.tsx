import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  MINIMO_OCULTO_MS,
  useRevalidarAoVoltarParaAba,
} from "./useRevalidarAoVoltarParaAba";

function Sonda() {
  useRevalidarAoVoltarParaAba();
  return null;
}

let visibilidade: DocumentVisibilityState = "visible";

function trocarVisibilidade(estado: DocumentVisibilityState) {
  visibilidade = estado;
  document.dispatchEvent(new Event("visibilitychange"));
}

function montar(cliente: QueryClient) {
  return render(
    <QueryClientProvider client={cliente}>
      <Sonda />
    </QueryClientProvider>,
  );
}

describe("useRevalidarAoVoltarParaAba (etapa 180)", () => {
  beforeEach(() => {
    visibilidade = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibilidade,
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("aba escondida por tempo volta revalidando o que esta na tela", () => {
    const cliente = new QueryClient();
    const revalidar = vi.spyOn(cliente, "refetchQueries").mockResolvedValue();
    montar(cliente);

    trocarVisibilidade("hidden");
    vi.setSystemTime(Date.now() + MINIMO_OCULTO_MS + 1_000);
    trocarVisibilidade("visible");

    expect(revalidar).toHaveBeenCalledWith({ type: "active", stale: true });
  });

  it("trocar de aba por pouco tempo nao dispara requisicao", () => {
    const cliente = new QueryClient();
    const revalidar = vi.spyOn(cliente, "refetchQueries").mockResolvedValue();
    montar(cliente);

    trocarVisibilidade("hidden");
    vi.setSystemTime(Date.now() + 2_000);
    trocarVisibilidade("visible");

    expect(revalidar).not.toHaveBeenCalled();
  });

  it("ficar visivel o tempo todo (primeiro clique na aba) nao dispara", () => {
    const cliente = new QueryClient();
    const revalidar = vi.spyOn(cliente, "refetchQueries").mockResolvedValue();
    montar(cliente);

    trocarVisibilidade("visible");

    expect(revalidar).not.toHaveBeenCalled();
  });

  it("depois de desmontar nao escuta mais", () => {
    const cliente = new QueryClient();
    const revalidar = vi.spyOn(cliente, "refetchQueries").mockResolvedValue();
    const { unmount } = montar(cliente);

    trocarVisibilidade("hidden");
    unmount();
    vi.setSystemTime(Date.now() + MINIMO_OCULTO_MS + 1_000);
    trocarVisibilidade("visible");

    expect(revalidar).not.toHaveBeenCalled();
  });
});
