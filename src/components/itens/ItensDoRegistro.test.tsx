import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { withQuery } from "@/test/renderWithQuery";
import { ItensDoRegistro } from "./ItensDoRegistro";

/**
 * Cobre os três estados da aba Itens das fichas de coleta e entrega: lista com
 * rodapé somado, vazio explicando de onde vêm os itens, e erro.
 */

const estado = vi.hoisted(() => ({
  resposta: {
    data: [] as unknown[],
    error: null as { message: string } | null,
  },
}));

vi.mock("@/integrations/supabase/client", () => {
  interface Chain {
    select: () => Chain;
    eq: () => Chain;
    order: () => Chain;
    limit: () => Chain;
    then: (aceitar: (valor: unknown) => unknown) => Promise<unknown>;
  }
  const criarChain = (): Chain => {
    const chain: Chain = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      then: (aceitar) =>
        Promise.resolve(aceitar(estado.resposta)) as Promise<unknown>,
    };
    return chain;
  };
  return { supabase: { from: () => criarChain() } };
});

beforeEach(() => {
  estado.resposta = { data: [], error: null };
});

describe("ItensDoRegistro", () => {
  it("lista os itens e soma peças e peso no rodapé", async () => {
    estado.resposta = {
      data: [
        {
          id: "i-1",
          champions_item_id: "CH-0001",
          quantidade: 10,
          peso_kg: 2.5,
          criado_em: "2026-12-17T01:00:00Z",
        },
        {
          id: "i-2",
          champions_item_id: "CH-0002",
          quantidade: 5,
          peso_kg: 1.5,
          criado_em: "2026-12-17T01:05:00Z",
        },
      ],
      error: null,
    };

    render(<ItensDoRegistro tabela="coleta_itens" paiId="c-1" />, {
      wrapper: withQuery(),
    });

    await waitFor(() =>
      expect(screen.getByText("CH-0001")).toBeInTheDocument(),
    );
    expect(screen.getByText("CH-0002")).toBeInTheDocument();
    expect(
      screen.getByText(/2 itens · 15 peça\(s\) · 4 kg/),
    ).toBeInTheDocument();
  });

  it("sem item explica que os itens vêm da vinculação", async () => {
    render(<ItensDoRegistro tabela="entrega_itens" paiId="e-1" />, {
      wrapper: withQuery(),
    });

    await waitFor(() =>
      expect(screen.getByText("Nenhum item vinculado")).toBeInTheDocument(),
    );
    expect(
      screen.getByText(/Esta entrega ainda não tem nenhum/),
    ).toBeInTheDocument();
  });

  it("erro de leitura não some em silêncio", async () => {
    estado.resposta = { data: [], error: { message: "permission denied" } };

    render(<ItensDoRegistro tabela="coleta_itens" paiId="c-1" />, {
      wrapper: withQuery(),
    });

    await waitFor(() =>
      expect(
        screen.getByText(/Não foi possível ler os itens/),
      ).toBeInTheDocument(),
    );
  });
});
