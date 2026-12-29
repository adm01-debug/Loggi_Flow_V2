import { supabase } from "@/integrations/supabase/client";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { log } from "@/utils/logSeguro";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  cargo: string | null;
}

// Etapa 042 do plano de UX: sessão expirada não joga o usuário no início.
// A rota de onde ele saiu fica guardada e o login devolve a pessoa para lá.
const RETURN_TO_KEY = "auth:returnTo";

export function rememberRouteBeforeAuth(path: string) {
  if (!path || path === "/" || path.startsWith("/auth")) return;
  try {
    sessionStorage.setItem(RETURN_TO_KEY, path);
  } catch {
    // storage bloqueado: cai no comportamento antigo (início)
  }
}

// Etapa 178 do plano de UX: expirar a sessao avisa em vez de sumir com a tela.
const SESSION_EXPIRED_KEY = "auth:sessaoExpirada";

/** Guarda a tela atual (com os filtros) como destino do proximo login. */
export function rememberCurrentRoute() {
  if (typeof window === "undefined") return;
  rememberRouteBeforeAuth(
    `${window.location.pathname}${window.location.search}`,
  );
}

/** Marca que a sessao caiu por tempo: o login avisa a pessoa ao reaparecer. */
export function markSessionExpired() {
  try {
    sessionStorage.setItem(SESSION_EXPIRED_KEY, "1");
  } catch {
    // storage bloqueado: segue sem o aviso
  }
}

/** Le e limpa a marca de sessao expirada (uma vez por login). */
export function consumeSessionExpired(): boolean {
  try {
    const marcado = sessionStorage.getItem(SESSION_EXPIRED_KEY) === "1";
    sessionStorage.removeItem(SESSION_EXPIRED_KEY);
    return marcado;
  } catch {
    return false;
  }
}

export function consumeRememberedRoute(): string {
  try {
    const path = sessionStorage.getItem(RETURN_TO_KEY);
    sessionStorage.removeItem(RETURN_TO_KEY);
    if (path && path.startsWith("/") && !path.startsWith("/auth")) return path;
  } catch {
    // storage bloqueado
  }
  return "/";
}

export const authService = {
  async fetchProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      log.error("[authService] falha ao carregar profile:", error);
      return null;
    }
    return data;
  },

  /** `null` = o servidor ainda espera o 2FA; os papéis são desconhecidos. */
  async fetchRoles(userId: string): Promise<string[] | null> {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (error) {
      if (error.code === "PT403") return null;
      log.error("[authService] falha ao carregar papeis:", error);
      return [];
    }
    return data.map((r: { role: string }) => r.role);
  },

  /** `false` = o servidor ainda espera o 2FA; tentar de novo depois do código. */
  async updateStreak(userId: string): Promise<false | void> {
    // Caminho certo: o RPC `update_user_streak()` (sem parâmetro, usa auth.uid())
    // é o único que mexe em `streak_days`. Antes só se gravava
    // `last_activity_date`, então a sequência exibida em Header/Ranking/Profile
    // nunca subia (ficha docs/pendencias/08-01-streak.md).
    //
    // O fallback existe porque a sobrecarga sem parâmetro chega por migration
    // (supabase/migrations/20261202120000_streak_por_auth_uid.sql): enquanto ela
    // não estiver aplicada, o RPC devolve erro e o comportamento anterior vale.
    try {
      // `gamification_enabled` desliga XP, moedas e conquistas (useGamification),
      // mas a sequencia de dias era gravada no login por este servico, que nao e
      // hook React e nao pode usar `useFeatureFlags`. Le a flag direto: desligada,
      // a sequencia congela no valor atual, sem apagar historico. Erro de leitura
      // nao desliga nada (flag ausente conta como ligada).
      const { data: linhaFlag, error: erroFlag } = await supabase
        .from("feature_flags")
        .select("key, is_enabled")
        .eq("key", "gamification_enabled")
        .maybeSingle();
      if (erroFlag?.code === "PT403") return false;
      if (
        isFlagDisabled(
          linhaFlag ? [linhaFlag as FeatureFlagRow] : [],
          "gamification_enabled",
        )
      ) {
        return;
      }

      const { error } = await supabase.rpc("update_user_streak");
      if (!error) return;

      const today = new Date().toISOString().slice(0, 10);
      await supabase
        .from("user_levels")
        .update({ last_activity_date: today })
        .eq("user_id", userId);
    } catch (err) {
      log.error("[authService] falha ao atualizar sequencia:", err);
    }
  },

  async signOut(): Promise<void> {
    await supabase.auth.signOut();
    // Etapa 050: o historico de navegacao e por usuario
    // (`recent-pages:<id>`). Ao sair, a chave que alimentou esta sessao e
    // descartada para o proximo login no mesmo navegador nao herdar a lista.
    let userId: string | undefined;
    try {
      userId = (await supabase.auth.getSession()).data.session?.user?.id;
    } catch {
      userId = undefined;
    }
    try {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const key = window.localStorage.key(i);
        if (!key || !key.startsWith("recent-pages")) continue;
        if (
          userId
            ? key === `recent-pages:${userId}` || key === "recent-pages"
            : true
        ) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {
      // storage bloqueado (modo privado) - nada a limpar
    }
  },
};
