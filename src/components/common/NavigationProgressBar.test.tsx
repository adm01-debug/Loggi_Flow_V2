import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NavigationProgressBar } from "./NavigationProgressBar";

const start = vi.fn();
const done = vi.fn();
vi.mock("nprogress", () => ({
  default: { configure: vi.fn(), start: () => start(), done: () => done() },
}));

function montar(qc: QueryClient) {
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <NavigationProgressBar />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Requisicao que fica pendente ate o teste liberar. */
function lenta(qc: QueryClient, chave: string) {
  let liberar: (v: string) => void = () => {};
  act(() => {
    void qc.fetchQuery({
      queryKey: [chave],
      queryFn: () =>
        new Promise<string>((r) => {
          liberar = r;
        }),
      retry: false,
    });
  });
  return () =>
    act(async () => {
      liberar("ok");
    });
}

describe("NavigationProgressBar (etapa 120)", () => {
  beforeEach(() => {
    start.mockClear();
    done.mockClear();
  });

  it("nao acende sem espera de verdade", () => {
    montar(new QueryClient());
    expect(start).not.toHaveBeenCalled();
  });

  it("acende durante a busca de dados e apaga quando ela termina", async () => {
    const qc = new QueryClient();
    montar(qc);

    const liberar = lenta(qc, "tela");
    await waitFor(() => expect(start).toHaveBeenCalled());

    await liberar();
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  it("acende durante uma acao (salvar/excluir)", async () => {
    const qc = new QueryClient();
    montar(qc);

    let liberar: (v: string) => void = () => {};
    act(() => {
      void qc
        .getMutationCache()
        .build(qc, {
          mutationFn: () =>
            new Promise<string>((r) => {
              liberar = r;
            }),
        })
        .execute(undefined);
    });
    await waitFor(() => expect(start).toHaveBeenCalled());

    await act(async () => {
      liberar("ok");
    });
    await waitFor(() => expect(done).toHaveBeenCalled());
  });

  /**
   * `NProgress.render()` acha a barra por `[role="bar"]` e escreve
   * `bar.style.transform` sem checar nulo. Trocar esse role quebra o app
   * inteiro: o TypeError sobe pelo render do React, cai no Error Boundary e a
   * tela nem monta (medido na CI em 2026-12-24, run 51627076018).
   */
  it("mantem o seletor [role=bar] que o nprogress usa para achar a barra", async () => {
    const barra = document.createElement("div");
    barra.id = "nprogress";
    barra.innerHTML =
      '<div class="bar" role="bar"><div class="peg"></div></div>' +
      '<div class="spinner"><div class="spinner-icon"></div></div>';
    document.body.appendChild(barra);
    document.querySelector("#nprogress .spinner")?.remove();

    const qc = new QueryClient();
    montar(qc);
    const liberar = lenta(qc, "seletor");
    await waitFor(() => expect(start).toHaveBeenCalled());

    const elemento = document.querySelector("#nprogress .bar");
    expect(elemento?.getAttribute("role")).toBe("bar");
    expect(elemento?.getAttribute("aria-hidden")).toBe("true");

    await liberar();
    barra.remove();
  });
});
