import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/test/renderWithQuery";

// `role_permissions` só aceita escrita de admin. A tela gravava sem olhar o
// resultado: RLS devolvendo erro ou zero linhas virava "Permissões atualizadas
// com sucesso!". O id da permissão é UUID (tem hífen), que o `split("-")` da
// chave truncava.

const PERMISSAO = "3f2b8a10-1111-4222-8333-444455556666";

const { toastSuccess, toastError, banco } = vi.hoisted(() => ({
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  banco: {
    insert: { error: null as unknown },
    delete: { error: null as unknown, count: 1 as number | null },
    inserts: [] as unknown[],
    deletes: [] as Array<{ opcoes: unknown; filtros: string[] }>,
    existentes: [] as Array<{
      id: string;
      role: string;
      permission_id: string;
    }>,
  },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ isAdmin: true }),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      if (tabela === "permissions") {
        const b: Record<string, unknown> = {};
        b.select = () => b;
        b.order = () =>
          Object.assign(Promise.resolve({ data: permissoes, error: null }), {
            order: () => Promise.resolve({ data: permissoes, error: null }),
          });
        return b;
      }
      return {
        select: () => Promise.resolve({ data: banco.existentes, error: null }),
        insert: (linha: unknown) => {
          banco.inserts.push(linha);
          return Promise.resolve(banco.insert);
        },
        delete: (opcoes: unknown) => {
          const registro = { opcoes, filtros: [] as string[] };
          banco.deletes.push(registro);
          const cadeia: Record<string, unknown> = {};
          cadeia.eq = (coluna: string, valor: string) => {
            registro.filtros.push(`${coluna}=${valor}`);
            return registro.filtros.length === 2
              ? Promise.resolve(banco.delete)
              : cadeia;
          };
          return cadeia;
        },
      };
    },
  },
}));

const permissoes = [
  {
    id: PERMISSAO,
    code: "coletas.ver",
    name: "Ver coletas",
    description: null,
    module: "coletas",
  },
];

import { PermissionMatrix } from "./PermissionMatrix";

async function marcarUsuarioESalvar() {
  render(
    <QueryClientProvider client={makeQueryClient()}>
      <PermissionMatrix />
    </QueryClientProvider>,
  );
  await screen.findByText("Ver coletas");
  const caixas = screen.getAllByRole("checkbox");
  // A segunda coluna é "Usuário" (a do admin vem desabilitada).
  fireEvent.click(caixas[1]);
  fireEvent.click(await screen.findByText(/Salvar Alterações/));
}

describe("PermissionMatrix — salvar não mente", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    banco.insert = { error: null };
    banco.delete = { error: null, count: 1 };
    banco.inserts = [];
    banco.deletes = [];
    banco.existentes = [];
  });

  it("insere com o id inteiro da permissão e avisa sucesso", async () => {
    await marcarUsuarioESalvar();
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
    expect(banco.inserts).toEqual([{ role: "user", permission_id: PERMISSAO }]);
  });

  it("erro do banco no insert vira aviso de erro, não de sucesso", async () => {
    banco.insert = { error: new Error("violates row-level security policy") };
    await marcarUsuarioESalvar();
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][0]).toContain("row-level security");
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("remover com zero linhas afetadas vira erro, não sucesso", async () => {
    banco.existentes = [{ id: "rp-1", role: "user", permission_id: PERMISSAO }];
    banco.delete = { error: null, count: 0 };
    await marcarUsuarioESalvar();
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][0]).toContain("nada foi alterado");
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(banco.deletes[0]).toEqual({
      opcoes: { count: "exact" },
      filtros: ["role=user", `permission_id=${PERMISSAO}`],
    });
  });
});
