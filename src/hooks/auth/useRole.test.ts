import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// O papel do usuario decide o que ele VE e o que ele PODE. Este hook nao tinha
// teste nenhum: trocar `hasRole` por `return true` ou perder o filtro do delete
// passaria pela CI em silencio.
interface Chamada {
  tabela: string;
  metodos: string[];
  ops: string[];
}

const mocks = vi.hoisted(() => ({
  auth: { user: null as { id: string } | null, isAdmin: false },
  rolesDoUsuario: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  todasAsRoles: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  insercao: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  remocao: {
    error: null as { message: string } | null,
    count: 1 as number | null,
  },
  limpeza: { error: null as { message: string } | null },
  chamadas: [] as Chamada[],
  toastSucesso: vi.fn(),
  toastErro: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: mocks.toastSucesso, error: mocks.toastErro },
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/integrations/supabase/client", () => {
  const criarQuery = (tabela: string) => {
    const metodos: string[] = [];
    const ops: string[] = [];

    const resolver = () => {
      mocks.chamadas.push({ tabela, metodos: [...metodos], ops: [...ops] });
      if (metodos.includes("insert")) return mocks.insercao;
      if (metodos.includes("delete")) {
        // Duas clausulas eq = remocao de um papel especifico; uma = limpeza
        // de todos os papeis antes de atribuir o novo.
        return metodos.filter((m) => m === "eq").length > 1
          ? mocks.remocao
          : mocks.limpeza;
      }
      if (metodos.includes("order")) return mocks.todasAsRoles;
      return mocks.rolesDoUsuario;
    };

    const query: Record<string, unknown> = {};
    for (const metodo of ["select", "insert", "delete", "eq", "order"]) {
      query[metodo] = (...args: unknown[]) => {
        metodos.push(metodo);
        ops.push(
          `${metodo}(${args
            .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
            .join("|")})`,
        );
        return query;
      };
    }
    query.single = () => {
      metodos.push("single");
      return Promise.resolve(resolver());
    };
    query.then = (
      ok?: (valor: unknown) => unknown,
      falha?: (erro: unknown) => unknown,
    ) => Promise.resolve(resolver()).then(ok, falha);
    return query;
  };

  return {
    supabase: { from: (tabela: string) => criarQuery(tabela) },
  };
});

import { renderHookWithQuery } from "@/test/renderWithQuery";

import { useRole } from "./useRole";

const USUARIO = "u-1";
const ALVO = "u-9";
const ADMIN = "admin";
const COMUM = "user";
const ERRO_RLS = { message: "permission denied" };

const linha = (role: string, userId = USUARIO) => ({
  id: `r-${role}-${userId}`,
  user_id: userId,
  role,
  created_at: "2026-12-01T00:00:00Z",
});

const comDelete = () =>
  mocks.chamadas.find((c) => c.metodos.includes("delete"));

beforeEach(() => {
  mocks.auth = { user: null, isAdmin: false };
  mocks.rolesDoUsuario = { data: [], error: null };
  mocks.todasAsRoles = { data: [], error: null };
  mocks.insercao = { data: null, error: null };
  mocks.remocao = { error: null, count: 1 };
  mocks.limpeza = { error: null };
  mocks.chamadas = [];
  mocks.toastSucesso.mockReset();
  mocks.toastErro.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("useRole - leitura do papel", () => {
  it("usuario deslogado: nao consulta o banco e nao e admin", async () => {
    // Sem sessao as duas queries ficam desabilitadas. Consultar com user
    // indefinido traria a tabela inteira (ou erro) para a tela de login.
    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.isLoadingRoles).toBe(false));
    expect(mocks.chamadas).toHaveLength(0);
    expect(result.current.userRoles).toEqual([]);
    expect(result.current.hasRole(ADMIN)).toBe(false);
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.currentRole).toBe(COMUM);
  });

  it("usuario admin: reconhece o papel e filtra pelo proprio id", async () => {
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.rolesDoUsuario = { data: [linha(ADMIN)], error: null };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.userRoles).toHaveLength(1));
    expect(result.current.hasRole(ADMIN)).toBe(true);
    expect(result.current.hasRole(COMUM)).toBe(false);
    expect(result.current.currentRole).toBe(ADMIN);
    // A consulta tem de ser escopada ao usuario logado.
    expect(mocks.chamadas[0].ops).toContain(`eq(user_id|${USUARIO})`);
  });

  it("usuario comum: nao recebe permissao de admin", async () => {
    mocks.auth = { user: { id: USUARIO }, isAdmin: false };
    mocks.rolesDoUsuario = { data: [linha(COMUM)], error: null };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.userRoles).toHaveLength(1));
    expect(result.current.hasRole(COMUM)).toBe(true);
    expect(result.current.hasRole(ADMIN)).toBe(false);
    expect(result.current.currentRole).toBe(COMUM);
    expect(result.current.isAdmin).toBe(false);
  });

  it("usuario sem papel nenhum cai no padrao 'user', nunca em admin", async () => {
    // Caso de borda: conta sem linha em user_roles. O fallback da linha 105
    // precisa ser o papel menos privilegiado.
    mocks.auth = { user: { id: USUARIO }, isAdmin: false };
    mocks.rolesDoUsuario = { data: [], error: null };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.isLoadingRoles).toBe(false));
    expect(result.current.userRoles).toEqual([]);
    expect(result.current.currentRole).toBe(COMUM);
    expect(result.current.hasRole(COMUM)).toBe(false);
    expect(result.current.hasRole(ADMIN)).toBe(false);
  });

  it("usuario com mais de um papel: hasRole reconhece os dois", async () => {
    // Combinacao permitida pelo schema (uma linha por papel). `hasRole` nao
    // pode olhar so a primeira linha, e `currentRole` tem de sair de um papel
    // real do usuario, nao do literal de fallback.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.rolesDoUsuario = {
      data: [linha(COMUM), linha(ADMIN)],
      error: null,
    };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.userRoles).toHaveLength(2));
    expect(result.current.hasRole(ADMIN)).toBe(true);
    expect(result.current.hasRole(COMUM)).toBe(true);
    expect(result.current.userRoles.map((r) => r.role)).toContain(
      result.current.currentRole,
    );
  });

  it("erro ao ler os papeis nao concede admin", async () => {
    // Fail-closed: se o banco recusa a leitura, a lista fica vazia e nenhuma
    // tela protegida abre por acidente.
    mocks.auth = { user: { id: USUARIO }, isAdmin: false };
    mocks.rolesDoUsuario = { data: null, error: ERRO_RLS };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.isLoadingRoles).toBe(false));
    expect(result.current.userRoles).toEqual([]);
    expect(result.current.hasRole(ADMIN)).toBe(false);
    expect(result.current.currentRole).toBe(COMUM);
  });
});

describe("useRole - lista geral de papeis", () => {
  it("nao busca a lista de todos os papeis quando nao e admin", async () => {
    // `enabled: isAdmin` e o que impede um usuario comum de puxar user_roles
    // inteira para o navegador.
    mocks.auth = { user: { id: USUARIO }, isAdmin: false };
    mocks.rolesDoUsuario = { data: [linha(COMUM)], error: null };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.userRoles).toHaveLength(1));
    expect(result.current.allRoles).toEqual([]);
    expect(mocks.chamadas.some((c) => c.metodos.includes("order"))).toBe(false);
  });

  it("admin recebe a lista geral ordenada por created_at desc", async () => {
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.rolesDoUsuario = { data: [linha(ADMIN)], error: null };
    mocks.todasAsRoles = {
      data: [linha(ADMIN), linha(COMUM, ALVO)],
      error: null,
    };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.allRoles).toHaveLength(2));
    const geral = mocks.chamadas.find((c) => c.metodos.includes("order"));
    expect(geral?.ops).toContain('order(created_at|{"ascending":false})');
  });

  it("erro na lista geral deixa allRoles vazio sem derrubar o hook", async () => {
    // A tela de administracao de papeis precisa continuar montada para
    // mostrar o estado de erro, em vez de estourar a excecao do banco.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.rolesDoUsuario = { data: [linha(ADMIN)], error: null };
    mocks.todasAsRoles = { data: null, error: ERRO_RLS };

    const { result } = renderHookWithQuery(() => useRole());

    await waitFor(() => expect(result.current.isLoadingAllRoles).toBe(false));
    expect(result.current.allRoles).toEqual([]);
    expect(result.current.hasRole(ADMIN)).toBe(true);
  });
});

describe("useRole - atribuir papel", () => {
  it("limpa os papeis atuais antes de inserir o novo", async () => {
    // O produto assume um papel por usuario: sem o delete o usuario ficaria
    // com dois papeis e `currentRole` passaria a depender da ordem do banco.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.insercao = { data: linha(ADMIN, ALVO), error: null };

    const { result } = renderHookWithQuery(() => useRole());
    await act(async () => {
      result.current.assignRole({ userId: ALVO, role: ADMIN });
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith(
        "Role atribuída com sucesso!",
      ),
    );
    expect(comDelete()?.ops).toEqual(["delete()", `eq(user_id|${ALVO})`]);
    const inseriu = mocks.chamadas.find((c) => c.metodos.includes("insert"));
    expect(inseriu?.ops[0]).toBe(
      `insert({"user_id":"${ALVO}","role":"${ADMIN}"})`,
    );
    expect(mocks.toastErro).not.toHaveBeenCalled();
  });

  it("avisa o operador quando a insercao falha", async () => {
    // Sem o toast de erro o admin acharia que a mudanca de papel foi aplicada.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.insercao = { data: null, error: ERRO_RLS };

    const { result } = renderHookWithQuery(() => useRole());
    await act(async () => {
      result.current.assignRole({ userId: ALVO, role: ADMIN });
    });

    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith("Erro ao atribuir role"),
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});

describe("useRole - remover papel", () => {
  it("remove apenas o papel pedido, nao todos os do usuario", async () => {
    // Perder o `eq("role", ...)` apagaria TODOS os papeis do usuario.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };

    const { result } = renderHookWithQuery(() => useRole());
    await act(async () => {
      result.current.removeRole({ userId: ALVO, role: ADMIN });
    });

    await waitFor(() =>
      expect(mocks.toastSucesso).toHaveBeenCalledWith(
        "Role removida com sucesso!",
      ),
    );
    expect(comDelete()?.ops).toEqual([
      'delete({"count":"exact"})',
      `eq(user_id|${ALVO})`,
      `eq(role|${ADMIN})`,
    ]);
  });

  it("avisa o operador quando a remocao falha", async () => {
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.remocao = { error: ERRO_RLS, count: null };

    const { result } = renderHookWithQuery(() => useRole());
    await act(async () => {
      result.current.removeRole({ userId: ALVO, role: ADMIN });
    });

    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith("Erro ao remover role"),
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });

  it("zero linhas removidas (RLS filtrou) nao avisa sucesso", async () => {
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };
    mocks.remocao = { error: null, count: 0 };

    const { result } = renderHookWithQuery(() => useRole());
    await act(async () => {
      result.current.removeRole({ userId: ALVO, role: ADMIN });
    });

    await waitFor(() =>
      expect(mocks.toastErro).toHaveBeenCalledWith("Erro ao remover role"),
    );
    expect(mocks.toastSucesso).not.toHaveBeenCalled();
  });
});

describe("useRole - estados de carregamento", () => {
  it("expoe isAssigning/isRemoving para travar o formulario", async () => {
    // A UI depende desses flags para nao disparar a mutation duas vezes.
    mocks.auth = { user: { id: USUARIO }, isAdmin: true };

    const { result } = renderHookWithQuery(() => useRole());

    expect(result.current.isAssigning).toBe(false);
    expect(result.current.isRemoving).toBe(false);
    await waitFor(() => expect(result.current.isLoadingRoles).toBe(false));
    expect(result.current.isLoadingAllRoles).toBe(false);
  });
});
