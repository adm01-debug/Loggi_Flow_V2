import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { CoberturaSegundoFator } from "./CoberturaSegundoFator";

function montar() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <CoberturaSegundoFator />
    </QueryClientProvider>,
  );
}

describe("CoberturaSegundoFator", () => {
  beforeEach(() => vi.clearAllMocks());

  it("mostra quem ativou e conta os admins sem 2FA", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          user_id: "1",
          nome: "Ana",
          email: "a@x.com",
          admin: true,
          tem_2fa: false,
        },
        {
          user_id: "2",
          nome: null,
          email: "b@x.com",
          admin: false,
          tem_2fa: true,
        },
      ],
      error: null,
    });
    montar();

    expect(
      await screen.findByText("Administradores sem 2FA: 1"),
    ).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    expect(screen.getByText("Não ativou")).toBeInTheDocument();
    expect(screen.getByText("b@x.com")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("admin_listar_segundo_fator");
  });

  it("mostra erro com nova tentativa quando o servidor recusa", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "42501" } });
    montar();

    expect(
      await screen.findByRole("button", { name: "Tentar de novo" }),
    ).toBeInTheDocument();
  });
});
