import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Session, User } from "@supabase/supabase-js";

const h = vi.hoisted(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://abcref.supabase.co");
  type AuthCb = (event: string, session: unknown) => Promise<void>;
  return {
    authCallback: null as AuthCb | null,
    unsubscribe: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    fetchProfile: vi.fn(),
    fetchRoles: vi.fn(),
    updateStreak: vi.fn(),
    serviceSignOut: vi.fn(),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((cb: typeof h.authCallback) => {
        h.authCallback = cb;
        return { data: { subscription: { unsubscribe: h.unsubscribe } } };
      }),
      signInWithPassword: h.signInWithPassword,
      signUp: h.signUp,
    },
  },
}));

vi.mock("@/services/api/authService", () => ({
  authService: {
    fetchProfile: h.fetchProfile,
    fetchRoles: h.fetchRoles,
    updateStreak: h.updateStreak,
    signOut: h.serviceSignOut,
  },
}));

import { AuthProvider, useAuth } from "./useAuth";

const TOKEN_KEY = "sb-abcref-auth-token";
const USER = { id: "user-1", email: "a@b.com" } as User;
const PROFILE = {
  id: "user-1",
  email: "a@b.com",
  full_name: "Ana",
  avatar_url: null,
  cargo: null,
};

function wrapper({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

function cacheSession(overrides: Record<string, unknown> = {}) {
  window.localStorage.setItem(
    TOKEN_KEY,
    JSON.stringify({
      access_token: "tok",
      refresh_token: "ref",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: USER,
      ...overrides,
    }),
  );
}

beforeEach(() => {
  window.localStorage.clear();
  h.authCallback = null;
  h.unsubscribe.mockReset();
  h.signInWithPassword.mockReset();
  h.signUp.mockReset();
  h.fetchProfile.mockReset().mockResolvedValue(PROFILE);
  h.fetchRoles.mockReset().mockResolvedValue(["admin"]);
  h.updateStreak.mockReset().mockResolvedValue(undefined);
  h.serviceSignOut.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useAuth - uso fora do provider", () => {
  it("lança erro claro sem AuthProvider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // jsdom reporta o erro de render como "uncaught"; evita poluir a saída.
    const silenciar = (e: ErrorEvent) => e.preventDefault();
    window.addEventListener("error", silenciar);
    try {
      expect(() => renderHook(() => useAuth())).toThrow(
        "useAuth must be used within an AuthProvider",
      );
    } finally {
      window.removeEventListener("error", silenciar);
    }
  });
});

describe("AuthProvider - hidratação da sessão em cache", () => {
  it("sem sessão guardada começa deslogado, sem buscar perfil", () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(h.fetchProfile).not.toHaveBeenCalled();
  });

  it("com sessão válida em cache já nasce logado e carrega perfil e papéis", async () => {
    cacheSession();
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.user).toEqual(USER);
    expect(result.current.session?.access_token).toBe("tok");
    expect(result.current.session?.token_type).toBe("bearer");
    expect(result.current.session?.expires_in).toBe(3600);

    await waitFor(() => expect(result.current.profile).toEqual(PROFILE));
    expect(result.current.roles).toEqual(["admin"]);
    expect(result.current.isAdmin).toBe(true);
    expect(h.fetchProfile).toHaveBeenCalledWith("user-1");
    expect(h.fetchRoles).toHaveBeenCalledWith("user-1");
  });

  it("chama updateStreak uma vez por dia e grava a chave de debounce", async () => {
    cacheSession();
    const today = new Date().toISOString().slice(0, 10);
    renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(h.updateStreak).toHaveBeenCalledWith("user-1"));
    expect(window.localStorage.getItem("streak_last_user-1")).toBe(today);
  });

  it("não repete updateStreak se já rodou hoje", async () => {
    cacheSession();
    const today = new Date().toISOString().slice(0, 10);
    window.localStorage.setItem("streak_last_user-1", today);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.profile).toEqual(PROFILE));
    expect(h.updateStreak).not.toHaveBeenCalled();
  });

  it("descarta e apaga token expirado há mais de 5 minutos", () => {
    cacheSession({ expires_at: Math.floor(Date.now() / 1000) - 600 });
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
    expect(window.localStorage.getItem(TOKEN_KEY)).toBeNull();
  });

  it("aceita token expirado há menos de 5 minutos (será renovado)", () => {
    cacheSession({ expires_at: Math.floor(Date.now() / 1000) - 60 });
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toEqual(USER);
  });

  it("ignora cache sem usuário ou sem access_token", () => {
    cacheSession({ access_token: undefined });
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
  });

  it("ignora cache com JSON inválido", () => {
    window.localStorage.setItem(TOKEN_KEY, "{lixo");
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.user).toBeNull();
  });

  it("preenche valores padrão quando o cache não traz refresh_token/expires", () => {
    cacheSession({ refresh_token: undefined, expires_at: undefined });
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.session?.refresh_token).toBe("");
    expect(typeof result.current.session?.expires_at).toBe("number");
  });

  it("falha ao buscar perfil não derruba o provider (erro logado)", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    h.fetchProfile.mockRejectedValue(new Error("rede"));
    cacheSession();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(errSpy).toHaveBeenCalled());
    expect(result.current.user).toEqual(USER);
    expect(result.current.profile).toBeNull();
  });
});

describe("AuthProvider - onAuthStateChange", () => {
  it("SIGNED_IN atualiza user/session e hidrata perfil", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    const session = { access_token: "novo", user: USER } as Session;

    await act(async () => {
      await h.authCallback?.("SIGNED_IN", session);
    });

    expect(result.current.session).toBe(session);
    expect(result.current.user).toEqual(USER);
    await waitFor(() => expect(result.current.profile).toEqual(PROFILE));
    expect(result.current.roles).toEqual(["admin"]);
  });

  it("SIGNED_OUT limpa user, session, perfil e papéis", async () => {
    cacheSession();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.profile).toEqual(PROFILE));

    await act(async () => {
      await h.authCallback?.("SIGNED_OUT", null);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(result.current.roles).toEqual([]);
    expect(result.current.isAdmin).toBe(false);
  });

  it("cancela a assinatura ao desmontar e ignora eventos depois disso", async () => {
    const { result, unmount } = renderHook(() => useAuth(), { wrapper });
    const cb = h.authCallback;
    unmount();
    expect(h.unsubscribe).toHaveBeenCalledTimes(1);

    await act(async () => {
      await cb?.("SIGNED_IN", { user: USER } as Session);
    });
    expect(result.current.user).toBeNull();
    expect(h.fetchProfile).not.toHaveBeenCalled();
  });
});

describe("AuthProvider - ações", () => {
  it("signIn envia credenciais e devolve o erro do Supabase", async () => {
    const authError = new Error("credenciais inválidas");
    h.signInWithPassword.mockResolvedValue({ error: authError });
    const { result } = renderHook(() => useAuth(), { wrapper });

    let out: { error: Error | null } | undefined;
    await act(async () => {
      out = await result.current.signIn("a@b.com", "senha");
    });

    expect(h.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.com",
      password: "senha",
    });
    expect(out?.error).toBe(authError);
    expect(result.current.isLoading).toBe(false);
  });

  it("signIn marca isLoading enquanto aguarda o Supabase", async () => {
    let resolve!: (v: { error: null }) => void;
    h.signInWithPassword.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    const { result } = renderHook(() => useAuth(), { wrapper });

    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.signIn("a@b.com", "x");
    });
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolve({ error: null });
      await pending;
    });
    expect(result.current.isLoading).toBe(false);
  });

  it("signUp recusa o cadastro aberto e nao chama o servico", async () => {
    // E123: conta so nasce por convite do admin (`gerenciar-usuarios`). Se este
    // teste voltar a passar chamando `auth.signUp`, o cadastro publico reabriu.
    const { result } = renderHook(() => useAuth(), { wrapper });

    let out: { error: Error | null } | undefined;
    await act(async () => {
      out = await result.current.signUp("a@b.com", "senha", "Ana Silva");
    });

    expect(h.signUp).not.toHaveBeenCalled();
    expect(out?.error).toBeInstanceOf(Error);
    expect(out?.error?.message).toMatch(/convite/i);
  });

  it("signOut chama o serviço e zera o estado local", async () => {
    cacheSession();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isAdmin).toBe(true));

    await act(async () => {
      await result.current.signOut();
    });

    expect(h.serviceSignOut).toHaveBeenCalledTimes(1);
    expect(result.current.user).toBeNull();
    expect(result.current.session).toBeNull();
    expect(result.current.profile).toBeNull();
    expect(result.current.roles).toEqual([]);
  });

  it("refreshProfile recarrega perfil e papéis do usuário logado", async () => {
    cacheSession();
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.roles).toEqual(["admin"]));

    const novo = { ...PROFILE, full_name: "Ana Maria" };
    h.fetchProfile.mockResolvedValue(novo);
    h.fetchRoles.mockResolvedValue(null);

    await act(async () => {
      await result.current.refreshProfile();
    });

    expect(result.current.profile).toEqual(novo);
    expect(result.current.roles).toEqual([]);
  });

  it("refreshProfile sem usuário não consulta nada", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.refreshProfile();
    });
    expect(h.fetchProfile).not.toHaveBeenCalled();
    expect(h.fetchRoles).not.toHaveBeenCalled();
  });
});
