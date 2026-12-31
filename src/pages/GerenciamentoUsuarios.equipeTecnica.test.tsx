import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// E107 criou o papel `dev` (cuida das credenciais de transportadora), mas
// nenhuma tela o concedia.
const { insert, not } = vi.hoisted(() => ({
  insert: vi.fn(),
  not: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => {
  const perfis = () =>
    Promise.resolve({
      data: [{ id: "u-2", email: "ana@exemplo.com", full_name: "Ana" }],
      error: null,
    });
  const papeis = () =>
    Promise.resolve({ data: [{ user_id: "u-2", role: "user" }], error: null });
  const from = (tabela: string) =>
    tabela === "profiles"
      ? { select: () => ({ order: perfis }) }
      : { select: papeis, insert, delete: () => ({ eq: () => ({ not }) }) };
  return { supabase: { from } };
});

vi.mock("@/lib/edgeClient", () => ({
  invokeEdge: vi.fn().mockResolvedValue({ usuarios: [] }),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true, user: { id: "u-1" } }),
}));

vi.mock("@/components/layout/MainLayout", () => ({
  MainLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/ui/select", () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value: string;
    onValueChange: (v: string) => void;
    children: React.ReactNode;
  }) => (
    <select
      aria-label="papel"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
    >
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => children,
  SelectItem: ({ value }: { value: string }) => (
    <option value={value}>{value}</option>
  ),
}));

import GerenciamentoUsuarios from "./GerenciamentoUsuarios";

describe("GerenciamentoUsuarios — papel da equipe técnica", () => {
  beforeEach(() => {
    insert.mockReset().mockResolvedValue({ error: null });
    not.mockReset().mockResolvedValue({ error: null });
  });

  it("concede `dev` sem tirar o acesso de usuário", async () => {
    render(
      <QueryClientProvider client={makeQueryClient()}>
        <GerenciamentoUsuarios />
      </QueryClientProvider>,
    );

    const editar = await screen.findAllByRole("button", {
      name: /editar role|editar papel|editar/i,
    });
    fireEvent.click(editar[0]);
    fireEvent.change(await screen.findByLabelText("papel"), {
      target: { value: "dev" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() =>
      expect(not).toHaveBeenCalledWith("role", "in", "(user,dev)"),
    );
    expect(insert.mock.calls.map((c) => c[0].role)).toEqual(["user", "dev"]);
  });
});
