import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeQueryClient } from "@/test/renderWithQuery";

// RLS de ip_access_rules: so admin escreve. Zero linha afetada chegava como
// sucesso: a regra de bloqueio parecia removida/desativada e continuava valendo.
const mocks = vi.hoisted(() => ({
  escrita: { error: null, count: 1 } as {
    error: { message: string } | null;
    count: number | null;
  },
  updateArgs: [] as unknown[][],
  deleteArgs: [] as unknown[][],
  toast: vi.fn(),
}));

vi.mock("@/hooks/ui/use-toast", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: { id: "u-1" }, isAdmin: true }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const regra = {
    id: "r-1",
    ip_pattern: "regra-teste",
    rule_type: "blacklist",
    description: null,
    is_active: true,
    created_at: "2026-12-01T10:00:00Z",
  };
  const from = () => {
    const eq = () => Promise.resolve(mocks.escrita);
    const update = (...args: unknown[]) => {
      mocks.updateArgs.push(args);
      return { eq };
    };
    const del = (...args: unknown[]) => {
      mocks.deleteArgs.push(args);
      return { eq };
    };
    const order = () => ({ limit: () => Promise.resolve({ data: [regra], error: null }) });
    const select = () => ({ order });
    return { select, update, delete: del };
  };
  // Contrato da edge `get-client-ip`: so GET.
  const invoke = (_nome: string, opcoes?: { method?: string }) =>
    Promise.resolve(
      opcoes?.method === "GET"
        ? { data: { ip: "ip-do-operador" }, error: null }
        : { data: null, error: new Error("METHOD_NOT_ALLOWED") },
    );
  return { supabase: { from, functions: { invoke } } };
});

import { IPAccessControl } from "./IPAccessControl";

beforeEach(() => {
  mocks.escrita = { error: null, count: 1 };
  mocks.updateArgs = [];
  mocks.deleteArgs = [];
  mocks.toast.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("sem rede"))),
  );
});

async function montar() {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <IPAccessControl />
    </QueryClientProvider>,
  );
  await screen.findByText("regra-teste");
}

async function removerRegra() {
  await montar();
  const botoes = screen.getAllByRole("button");
  // o ultimo botao da linha da regra e a lixeira
  fireEvent.click(botoes[botoes.length - 1]);
  fireEvent.click(await screen.findByText("Remover regra"));
}

describe("IPAccessControl - IP de quem esta na tela", () => {
  it("busca o IP com GET e mostra o valor", async () => {
    await montar();

    expect(await screen.findByText("ip-do-operador")).toBeTruthy();
  });
});

describe("IPAccessControl - desativar regra", () => {
  it("count 1 pede count exact e nao mostra erro", async () => {
    await montar();
    fireEvent.click(screen.getByRole("switch"));

    await waitFor(() => expect(mocks.updateArgs).toHaveLength(1));
    expect(mocks.updateArgs[0][1]).toEqual({ count: "exact" });
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("count 0 (RLS filtrou) mostra erro de atualizacao", async () => {
    mocks.escrita = { error: null, count: 0 };

    await montar();
    fireEvent.click(screen.getByRole("switch"));

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao atualizar regra",
          variant: "destructive",
        }),
      ),
    );
  });
});

describe("IPAccessControl - remover regra", () => {
  it("count 1 pede count exact e avisa sucesso", async () => {
    await removerRegra();

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith({ title: "Regra removida" }),
    );
    expect(mocks.deleteArgs[0]).toEqual([{ count: "exact" }]);
  });

  it("count 0 (RLS filtrou) mostra erro e nao avisa sucesso", async () => {
    mocks.escrita = { error: null, count: 0 };

    await removerRegra();

    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Erro ao remover regra",
          variant: "destructive",
        }),
      ),
    );
    expect(mocks.toast).not.toHaveBeenCalledWith({ title: "Regra removida" });
  });
});
