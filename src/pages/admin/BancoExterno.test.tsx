// Ficha 05-10, item 3: `useExternalDbBridge` existia sem nenhuma tela e com o
// contrato trocado (`operation` em vez de `action`, `filters` como objeto), de
// modo que qualquer chamada voltaria 422 da edge function. Estes casos provam o
// corpo que a tela envia e os tres estados do resultado.
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { invokeMock, toastMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/edgeClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/edgeClient")>()),
  invokeEdge: invokeMock,
}));
vi.mock("sonner", () => ({ toast: toastMock }));

import BancoExterno from "./BancoExterno";

function renderizar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <BancoExterno />
    </QueryClientProvider>,
  );
}

function consultar(tabela: string) {
  fireEvent.change(screen.getByLabelText(/tabela/i), {
    target: { value: tabela },
  });
  fireEvent.click(screen.getByRole("button", { name: /consultar/i }));
}

describe("Banco Externo: ponte com a edge function", () => {
  beforeAll(() => {
    // O Select do shadcn (Radix) usa APIs que o jsdom nao implementa.
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.releasePointerCapture = vi.fn();
  });

  beforeEach(() => {
    invokeMock.mockReset();
    toastMock.error.mockClear();
  });

  it("envia o corpo no contrato que a function exige", async () => {
    invokeMock.mockResolvedValue({ data: [] });
    renderizar();
    consultar("pedidos");

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock).toHaveBeenCalledWith("external-db-bridge", {
      action: "select",
      table: "pedidos",
      selectColumns: "*",
      limit: 50,
      filters: [],
      countMode: "exact",
    });
  });

  it("monta o filtro como array de coluna, operador e valor", async () => {
    invokeMock.mockResolvedValue({ data: [] });
    renderizar();
    fireEvent.change(screen.getByLabelText(/filtro: coluna/i), {
      target: { value: "status" },
    });
    fireEvent.change(screen.getByLabelText(/^valor$/i), {
      target: { value: "pago" },
    });
    // O Select do shadcn (Radix) nao abre no jsdom por falta de PointerEvent;
    // o teclado abre a lista e escolhe o operador.
    const gatilho = screen.getByLabelText("Operador do filtro");
    fireEvent.keyDown(gatilho, { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "eq" }));
    consultar("pedidos");

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    expect(invokeMock.mock.calls[0][1].filters).toEqual([
      { column: "status", operator: "eq", value: "pago" },
    ]);
  });

  it("mostra as linhas devolvidas", async () => {
    invokeMock.mockResolvedValue({
      data: [{ id: 1, status: "pago" }],
      count: 1,
      duration_ms: 12,
    });
    renderizar();
    consultar("pedidos");

    expect(await screen.findByText("pago")).toBeTruthy();
    expect(screen.getByText(/1 linha\(s\)/)).toBeTruthy();
  });

  it("avisa quando a consulta volta sem registros", async () => {
    invokeMock.mockResolvedValue({ data: [] });
    renderizar();
    consultar("pedidos");

    expect(await screen.findByText("Nenhuma linha")).toBeTruthy();
  });

  it("mostra o motivo que a function devolveu no corpo do erro", async () => {
    const erro = Object.assign(
      new Error("Edge Function returned a non-2xx status code"),
      {
        context: new Response(
          JSON.stringify({
            error: "Validation error",
            field: "table",
            message:
              "EXTERNAL_DB_ALLOWED_TABLES nao configurado: nenhuma tabela e permitida",
          }),
          { status: 422, headers: { "content-type": "application/json" } },
        ),
      },
    );
    const { EdgeContractError } = await import("@/lib/edgeClient");
    invokeMock.mockRejectedValue(
      new EdgeContractError({
        message:
          "EXTERNAL_DB_ALLOWED_TABLES nao configurado: nenhuma tabela e permitida",
        code: "VALIDATION_FAILED",
        status: 422,
      }),
    );
    renderizar();
    consultar("pedidos");

    expect(
      await screen.findByText(/EXTERNAL_DB_ALLOWED_TABLES nao configurado/),
    ).toBeTruthy();
    expect(toastMock.error).toHaveBeenCalled();
  });
});
