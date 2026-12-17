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
      queryFn: () => new Promise<string>((r) => { liberar = r; }),
      retry: false,
    });
  });
  return () => act(async () => { liberar("ok"); });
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
        .build(qc, { mutationFn: () => new Promise<string>((r) => { liberar = r; }) })
        .execute(undefined);
    });
    await waitFor(() => expect(start).toHaveBeenCalled());

    await act(async () => { liberar("ok"); });
    await waitFor(() => expect(done).toHaveBeenCalled());
  });
});
