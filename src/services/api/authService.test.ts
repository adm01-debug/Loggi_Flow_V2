import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Este servico decide o que o app sabe sobre quem entrou: perfil, papeis e
// sequencia (streak). Nenhum caminho de erro tinha teste — e justamente o erro
// que define se a falha e "tela vazia" ou "usuario virou admin por acidente".
const mocks = vi.hoisted(() => ({
  perfil: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  papeis: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  flag: {
    data: null as unknown,
    error: null as { message: string } | null,
  },
  rpc: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
  tabelas: [] as string[],
  filtros: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => {
  const resultado = (tabela: string) => {
    if (tabela === "profiles") return mocks.perfil;
    if (tabela === "user_roles") return mocks.papeis;
    if (tabela === "feature_flags") return mocks.flag;
    return { data: null, error: null };
  };

  const criarQuery = (tabela: string) => {
    const query: Record<string, unknown> = {};
    query.select = () => query;
    query.update = (valores: unknown) => {
      mocks.update(tabela, valores);
      return query;
    };
    query.eq = (coluna: string, valor: unknown) => {
      mocks.filtros.push(`${tabela}.${coluna}=${String(valor)}`);
      return query;
    };
    query.maybeSingle = () => Promise.resolve(resultado(tabela));
    query.then = (
      ok?: (valor: unknown) => unknown,
      falha?: (erro: unknown) => unknown,
    ) => Promise.resolve(resultado(tabela)).then(ok, falha);
    return query;
  };

  return {
    supabase: {
      from: (tabela: string) => {
        mocks.tabelas.push(tabela);
        return criarQuery(tabela);
      },
      rpc: (...args: unknown[]) => mocks.rpc(...args),
      auth: { signOut: () => mocks.signOut() },
    },
  };
});

import {
  authService,
  consumeSessionExpired,
  markSessionExpired,
  rememberCurrentRoute,
} from "./authService";

const USUARIO = "u-1";
const RPC_STREAK = "update_user_streak";
const ERRO_RLS = { message: "permission denied" };

let logErro: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.perfil = { data: null, error: null };
  mocks.papeis = { data: null, error: null };
  mocks.flag = { data: null, error: null };
  mocks.tabelas = [];
  mocks.filtros = [];
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({ error: null });
  mocks.update.mockReset();
  mocks.signOut.mockReset();
  mocks.signOut.mockResolvedValue({ error: null });
  logErro = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logErro.mockRestore();
  vi.useRealTimers();
});

describe("authService.fetchProfile", () => {
  it("devolve o perfil do usuario consultado", async () => {
    // Protege a consulta: tabela `profiles` filtrada pelo id de quem entrou.
    // Filtrar pela coluna errada vazaria perfil de outra pessoa.
    mocks.perfil = {
      data: {
        id: USUARIO,
        email: "a@b.com",
        full_name: "Ana",
        avatar_url: null,
        cargo: "Analista",
      },
      error: null,
    };

    const perfil = await authService.fetchProfile(USUARIO);

    expect(perfil).toMatchObject({ id: USUARIO, full_name: "Ana" });
    expect(mocks.tabelas).toContain("profiles");
    expect(mocks.filtros).toContain(`profiles.id=${USUARIO}`);
  });

  it("devolve null quando o banco recusa a consulta", async () => {
    // Erro de RLS nao pode virar excecao na arvore de componentes: o app
    // segue sem perfil em vez de quebrar a tela inteira.
    mocks.perfil = { data: null, error: ERRO_RLS };

    const perfil = await authService.fetchProfile(USUARIO);

    expect(perfil).toBeNull();
    expect(logErro).toHaveBeenCalled();
  });

  it("devolve null quando o usuario nao tem linha em profiles", async () => {
    // Caso de borda real: conta criada no auth sem perfil ainda. Nao e erro,
    // e ausencia — e nao deve logar como erro.
    mocks.perfil = { data: null, error: null };

    const perfil = await authService.fetchProfile(USUARIO);

    expect(perfil).toBeNull();
    expect(logErro).not.toHaveBeenCalled();
  });
});

describe("authService.fetchRoles", () => {
  it("devolve apenas os nomes dos papeis", async () => {
    // O resto do app compara string de papel; devolver o objeto inteiro
    // faria todo `roles.includes("admin")` dar falso.
    mocks.papeis = {
      data: [{ role: "admin" }, { role: "user" }],
      error: null,
    };

    const papeis = await authService.fetchRoles(USUARIO);

    expect(papeis).toEqual(["admin", "user"]);
    expect(mocks.filtros).toContain(`user_roles.user_id=${USUARIO}`);
  });

  it("devolve lista vazia quando o banco recusa a consulta", async () => {
    // Fail-closed: erro ao ler papeis NUNCA pode conceder papel. Lista vazia
    // significa usuario comum, nao admin.
    mocks.papeis = { data: null, error: ERRO_RLS };

    const papeis = await authService.fetchRoles(USUARIO);

    expect(papeis).toEqual([]);
    expect(papeis).not.toContain("admin");
    expect(logErro).toHaveBeenCalled();
  });

  it("devolve null quando o servidor ainda espera o 2FA", async () => {
    mocks.papeis = { data: null, error: { message: "2FA", code: "PT403" } as typeof ERRO_RLS };

    expect(await authService.fetchRoles(USUARIO)).toBeNull();
  });

  it("devolve lista vazia quando o usuario nao tem papel nenhum", async () => {
    mocks.papeis = { data: [], error: null };

    const papeis = await authService.fetchRoles(USUARIO);

    expect(papeis).toEqual([]);
  });
});

describe("authService.updateStreak", () => {
  it("usa o RPC sem parametro e nao grava direto quando ele funciona", async () => {
    // O RPC `update_user_streak()` e o unico caminho que mexe em `streak_days`
    // (comentario em authService.ts:40-47). Se o fallback rodasse junto, a
    // sequencia exibida no Header/Ranking seria sobrescrita.
    mocks.rpc.mockResolvedValue({ error: null });

    await authService.updateStreak(USUARIO);

    expect(mocks.rpc).toHaveBeenCalledWith(RPC_STREAK);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("cai no fallback de last_activity_date quando o RPC devolve erro", async () => {
    // Enquanto a migration do RPC nao estiver aplicada, o comportamento antigo
    // vale: grava a data de hoje em user_levels, filtrando pelo usuario.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
    mocks.rpc.mockResolvedValue({ error: { message: "function not found" } });

    await authService.updateStreak(USUARIO);

    expect(mocks.update).toHaveBeenCalledWith("user_levels", {
      last_activity_date: "2026-12-02",
    });
    expect(mocks.filtros).toContain(`user_levels.user_id=${USUARIO}`);
  });

  it("engole excecao do RPC sem propagar para quem chamou", async () => {
    // Chamado durante o login (useAuth); uma excecao aqui travaria a entrada.
    mocks.rpc.mockRejectedValue(new Error("rede fora"));

    await expect(authService.updateStreak(USUARIO)).resolves.toBeUndefined();
    expect(logErro).toHaveBeenCalled();
  });

  it("com gamification_enabled desligada, a sequencia nao e gravada", async () => {
    // A flag desliga XP, moedas e conquistas em useGamification; a sequencia de
    // dias era gravada aqui, no login, e seguia subindo com a premiacao suspensa.
    mocks.flag = {
      data: { key: "gamification_enabled", is_enabled: false },
      error: null,
    };

    await authService.updateStreak(USUARIO);

    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("com gamification_enabled ligada, a sequencia continua sendo gravada", async () => {
    mocks.flag = {
      data: { key: "gamification_enabled", is_enabled: true },
      error: null,
    };

    await authService.updateStreak(USUARIO);

    expect(mocks.rpc).toHaveBeenCalledWith(RPC_STREAK);
  });

  it("flag ausente nao desliga a sequencia", async () => {
    // `isFlagDisabled` so desliga quando a linha existe e esta off: erro de
    // leitura ou banco sem a flag nao pode congelar a sequencia de todo mundo.
    mocks.flag = { data: null, error: ERRO_RLS };

    await authService.updateStreak(USUARIO);

    expect(mocks.rpc).toHaveBeenCalledWith(RPC_STREAK);
  });

  it("engole excecao do proprio fallback", async () => {
    // Os dois caminhos ficam dentro do mesmo try: falhar o fallback tambem
    // nao pode derrubar o login.
    mocks.rpc.mockResolvedValue({ error: { message: "function not found" } });
    mocks.update.mockImplementation(() => {
      throw new Error("coluna inexistente");
    });

    await expect(authService.updateStreak(USUARIO)).resolves.toBeUndefined();
    expect(logErro).toHaveBeenCalled();
  });
});

describe("authService.signOut", () => {
  it("delega a saida para o cliente Supabase", async () => {
    // Sair tem de limpar a sessao no cliente; um no-op aqui deixaria o
    // usuario "deslogado" na UI mas com token valido no storage.
    await authService.signOut();

    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});

describe("sessao expirada (etapa 178)", () => {
  afterEach(() => {
    sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("guarda a tela atual com os filtros para o proximo login", () => {
    // Expirar no meio de uma lista filtrada nao pode custar a navegacao.
    window.history.replaceState({}, "", "/envios?status=atrasado&pagina=2");

    rememberCurrentRoute();

    expect(sessionStorage.getItem("auth:returnTo")).toBe(
      "/envios?status=atrasado&pagina=2",
    );
  });

  it("nao guarda o inicio nem a propria tela de login", () => {
    window.history.replaceState({}, "", "/");
    rememberCurrentRoute();
    expect(sessionStorage.getItem("auth:returnTo")).toBeNull();

    window.history.replaceState({}, "", "/auth");
    rememberCurrentRoute();
    expect(sessionStorage.getItem("auth:returnTo")).toBeNull();
  });

  it("a marca de sessao expirada e lida uma vez so", () => {
    markSessionExpired();

    expect(consumeSessionExpired()).toBe(true);
    expect(consumeSessionExpired()).toBe(false);
  });

  it("sem marca, o aviso nao aparece", () => {
    expect(consumeSessionExpired()).toBe(false);
  });
});
