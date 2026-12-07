import { describe, expect, it, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useGlobalSearch } from "./useGlobalSearch";

const { respostas, auth } = vi.hoisted(() => ({
  respostas: {} as Record<string, unknown>,
  auth: { isAdmin: false },
}));

vi.mock("@/hooks/auth/useAuth", () => ({ useAuth: () => auth }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const resultado = { data: respostas[tabela] ?? [], error: null };
      const construtor: Record<string, unknown> = {};
      const encadear = () => construtor;
      for (const metodo of ["select", "is", "or", "limit", "eq", "order"]) {
        construtor[metodo] = encadear;
      }
      construtor.then = (resolver: (v: unknown) => unknown) =>
        resolver(resultado);
      return construtor;
    },
  },
}));

function envolver({ children }: { children: ReactNode }) {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
  );
}

describe("useGlobalSearch — etapa 135", () => {
  beforeEach(() => {
    for (const chave of Object.keys(respostas)) delete respostas[chave];
    Object.assign(respostas, {
      entregas: [
        {
          id: "e1",
          numero_entrega: "ENT-2026-0001",
          endereco_entrega: "Rua A, 10",
          status: "entregue",
          codigo_rastreamento: "BR123",
        },
      ],
      coletas: [
        {
          id: "c1",
          numero_coleta: "COL-2026-0001",
          endereco_coleta: "Rua B, 20",
          status: "pendente",
          codigo_rastreamento: "BR456",
        },
      ],
      clientes: [],
      fornecedores: [],
      transportadoras: [],
    });
  });

  it("entrega aponta para o registro, não para a lista", async () => {
    const { result } = renderHook(() => useGlobalSearch(), {
      wrapper: envolver,
    });
    act(() => result.current.setQuery("ENT-2026"));

    await waitFor(() => expect(result.current.results.length).toBeGreaterThan(0));
    const entrega = result.current.results.find((r) => r.type === "entrega");
    expect(entrega?.url).toBe("/envios/e1");
  });

  it("coleta aponta para o registro", async () => {
    const { result } = renderHook(() => useGlobalSearch(), {
      wrapper: envolver,
    });
    act(() => result.current.setQuery("COL-2026"));

    await waitFor(() => expect(result.current.results.length).toBeGreaterThan(0));
    const coleta = result.current.results.find((r) => r.type === "coleta");
    expect(coleta?.url).toBe("/coletas/c1");
  });
});

describe("useGlobalSearch — telas do registro (etapa 136)", () => {
  beforeEach(() => {
    for (const chave of Object.keys(respostas)) delete respostas[chave];
    auth.isAdmin = false;
  });

  it("encontra tela pelo nome e mostra a seção do menu", async () => {
    const { result } = renderHook(() => useGlobalSearch(), {
      wrapper: envolver,
    });
    act(() => result.current.setQuery("cotação frete"));

    await waitFor(() =>
      expect(result.current.results.some((r) => r.type === "page")).toBe(true),
    );
    const tela = result.current.results.find((r) => r.url === "/cotacao-frete");
    expect(tela?.title).toBe("Cotação Frete");
    expect(tela?.subtitle).toBe("Rede Logística");
  });

  it("tela administrativa não aparece para quem não é administrador", async () => {
    const { result } = renderHook(() => useGlobalSearch(), {
      wrapper: envolver,
    });
    act(() => result.current.setQuery("lixeira"));

    // Nenhuma outra tela contem "lixeira": a lista fica vazia para o operador.
    await waitFor(() => expect(result.current.query).toBe("lixeira"));
    expect(result.current.results.some((r) => r.url === "/lixeira")).toBe(false);
  });

  it("administrador vê a tela administrativa", async () => {
    auth.isAdmin = true;
    const { result } = renderHook(() => useGlobalSearch(), {
      wrapper: envolver,
    });
    act(() => result.current.setQuery("lixeira"));

    await waitFor(() =>
      expect(result.current.results.some((r) => r.url === "/lixeira")).toBe(
        true,
      ),
    );
  });
});
