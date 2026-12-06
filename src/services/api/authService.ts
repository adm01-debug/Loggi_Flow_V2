import { supabase } from "@/integrations/supabase/client";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  cargo: string | null;
}

export const authService = {
  async fetchProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching profile:", error);
      return null;
    }
    return data;
  },

  async fetchRoles(userId: string): Promise<string[]> {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (error) {
      console.error("Error fetching roles:", error);
      return [];
    }
    return data.map((r: { role: string }) => r.role);
  },

  async updateStreak(userId: string): Promise<void> {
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
      const { data: linhaFlag } = await supabase
        .from("feature_flags")
        .select("key, is_enabled")
        .eq("key", "gamification_enabled")
        .maybeSingle();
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
      console.error("Error updating streak:", err);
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
        if (userId ? key === `recent-pages:${userId}` || key === "recent-pages" : true) {
          window.localStorage.removeItem(key);
        }
      }
    } catch {
      // storage bloqueado (modo privado) - nada a limpar
    }
  },
};
