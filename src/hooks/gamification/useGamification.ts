import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/auth/useAuth";
import { useFeatureFlags } from "@/hooks/security/useFeatureFlags";
import { isFlagDisabled, type FeatureFlagRow } from "@/lib/featureFlagValue";
import { toast } from "sonner";
import { descreverFalha } from "@/lib/mensagensErro";

type UserLevelRow = {
  current_xp?: number | null;
  total_xp?: number | null;
  level?: number | null;
  coins?: number | null;
  streak_days?: number | null;
  nexus_score?: number | null;
  rank?: { name: string; color: string } | null;
  [key: string]: unknown;
};

// P18 (revisado em 2026-12-02, ficha 08-04): tabelas que este hook le de fato,
// conferidas no banco oficial: achievements, reward_items, user_levels,
// user_achievements, user_ranks. RPC: add_user_xp. As antigas rank_badges,
// task_gifts e rewards nao existem. Sobre `update_user_streak` (ficha 08-01):
// hoje existe so a versao `update_user_streak(p_user_id uuid)`, com EXECUTE
// apenas para `postgres, service_role` — medido no catalogo do banco oficial em
// 2026-12-02 (`information_schema.routine_privileges`), e e por isso que a
// chamada do front devolvia 403. A migration
// `supabase/migrations/20261202120000_streak_por_auth_uid.sql` ainda NAO foi
// aplicada (nao ha sobrecarga sem argumento no catalogo); quando for, ela cria
// `update_user_streak()`, que resolve o dono por `auth.uid()` e tem EXECUTE
// para `authenticated` — ou seja, o front passa a poder chamar a versao SEM
// argumento, e so ela; a de `p_user_id` continua restrita ao `service_role`.
// As queryKeys abaixo usam o nome da tabela real, para a chave nao mentir sobre
// a origem do dado.

export type BadgeTier = "bronze" | "silver" | "gold" | "platinum" | "diamond";
export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

export interface RankBadge {
  id: string;
  name: string;
  description: string;
  tier: BadgeTier;
  icon_url: string;
  xp_requirement: number;
  code: string;
  icon: string;
  rarity: BadgeRarity;
  xp_reward: number;
  coins_reward: number;
  category: string;
}

export interface TaskGift {
  id: string;
  name: string;
  description: string;
  coin_cost: number;
  stock_quantity: number;
  image_url: string;
}

const tierFromRequirement = (req: number): RankBadge["tier"] => {
  if (req >= 1000) return "diamond";
  if (req >= 500) return "platinum";
  if (req >= 100) return "gold";
  if (req >= 25) return "silver";
  return "bronze";
};

const tierToRarity = (tier: RankBadge["tier"]): RankBadge["rarity"] => {
  if (tier === "diamond") return "legendary";
  if (tier === "platinum") return "epic";
  if (tier === "gold") return "rare";
  return "common";
};

/**
 * E043 / D35: `nexus_score` tem default 0 e nada o recalcula, entao 0 nao quer
 * dizer "eficiencia zero" - quer dizer "ninguem calculou ainda". Devolve `null`
 * nesse caso para a tela poder dizer "sem dados" em vez de 0%.
 */
function scoreCalculado(bruto: number | null | undefined): number | null {
  if (bruto === null || bruto === undefined) return null;
  const n = Number(bruto);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export const useGamification = (userIdParam?: string) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  // P23: a maioria dos consumidores chama useGamification() sem argumento.
  // Sem este fallback o `enabled: !!userId` desligava todas as queries e o
  // saldo/XP/nivel apareciam zerados em toda a UI.
  const userId = userIdParam ?? user?.id;

  // `gamification_enabled` esta no banco (hoje ligada) e nenhum codigo a lia:
  // com a gamificacao desligada nas configuracoes o sistema seguia pagando XP,
  // moedas e conquistas. Desligada, so as gravacoes param — a leitura de saldo,
  // nivel e historico continua, para nao apagar o que o usuario ja ganhou.
  // Enquanto as flags carregam tambem barra, para nao pagar antes de saber.
  const { flags, isLoading: carregandoFlags } = useFeatureFlags();
  const gamificacaoAtiva = !isFlagDisabled(
    flags as FeatureFlagRow[],
    "gamification_enabled",
  );
  const exigirGamificacaoAtiva = () => {
    if (carregandoFlags) {
      throw new Error("Verificando se a gamificação está ativa");
    }
    if (!gamificacaoAtiva) {
      throw new Error("Gamificação desativada nas configurações");
    }
  };

  const {
    data: profile,
    isLoading: loadingProfile,
    isError: isErrorProfile,
  } = useQuery({
    queryKey: ["userLevel", userId],
    enabled: !!userId,
    queryFn: async () => {
      // P23: XP e moedas vivem em user_levels; profiles nao tem xp/coins.
      const { data, error } = await supabase
        .from("user_levels")
        .select("*, rank:user_ranks(*)")
        .eq("user_id", userId as string)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as UserLevelRow | null;
    },
  });

  const {
    data: badges,
    isLoading: loadingBadges,
    isError: isErrorBadges,
  } = useQuery({
    // Chave com o nome da tabela que a query le de verdade. Era "rank_badges",
    // tabela que nao existe no banco — chave mentindo sobre a origem do dado.
    queryKey: ["achievements"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("achievements")
        .select("*")
        .order("requirement_value", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((b) => {
        const req =
          ((b as Record<string, unknown>).requirement_value as number) || 0;
        const tier = tierFromRequirement(req);
        return {
          ...b,
          tier,
          icon_url: (b as Record<string, unknown>).icon || "",
          xp_requirement: req,
          code: String((b as Record<string, unknown>).name || "")
            .toLowerCase()
            .replace(/\s+/g, "_"),
          icon: (b as Record<string, unknown>).icon || "Award",
          rarity: tierToRarity(tier),
          xp_reward: (b as Record<string, unknown>).xp_reward || 0,
          coins_reward: (b as Record<string, unknown>).coins_reward || 0,
          category:
            (b as Record<string, unknown>).requirement_type || "performance",
        } as unknown as RankBadge;
      });
    },
  });

  const {
    data: gifts,
    isLoading: loadingGifts,
    isError: isErrorGifts,
  } = useQuery({
    // Era "task_gifts", tabela inexistente. A query le `reward_items`.
    queryKey: ["reward_items"],
    queryFn: async () => {
      // P18: tabela real no banco deployado é `reward_items` (ver types.ts).
      // Colunas: available, coins_cost, category, rarity, stock, etc.
      const { data, error } = await supabase
        .from("reward_items")
        .select("*")
        .eq("available", true)
        .order("coins_cost", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        description: (r as Record<string, unknown>).description || "",
        coin_cost: r.coins_cost,
        stock_quantity: ((r as Record<string, unknown>).stock as number) ?? 0,
        image_url: (r as Record<string, unknown>).icon || "",
      })) as TaskGift[];
    },
  });

  const {
    data: unlockedAchievementIds,
    isLoading: loadingAchievements,
    isError: isErrorAchievements,
  } = useQuery({
    queryKey: ["user_achievements", userId],
    enabled: !!userId,
    queryFn: async () => {
      // P18: tabela user_achievements existe neste schema (linhas com
      // achievement_id, mesmo formato da versão .tsx).
      const { data, error } = await supabase
        .from("user_achievements")
        .select("achievement_id")
        .eq("user_id", userId as string);
      if (error) throw error;
      return new Set<string>((data ?? []).map((a) => a.achievement_id));
    },
  });

  const awardPointsMutation = useMutation({
    mutationFn: async ({ xp, coins }: { xp: number; coins: number }) => {
      exigirGamificacaoAtiva();
      if (!userId) throw new Error("User not authenticated");
      // P18: RPC add_user_xp é o RPC real do schema em uso.
      const { error } = await supabase.rpc("add_user_xp", {
        p_user_id: userId,
        p_xp_amount: xp,
        p_coins_amount: coins,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["userLevel", userId] });
    },
    onError: (e) => toast.error("Erro: " + descreverFalha(e, "registrar os pontos")),
  });

  const xpValue = profile?.total_xp || 0;
  const levelValue = profile?.level || Math.floor(Math.sqrt(xpValue / 100)) + 1;
  const levelStartXP = Math.pow(levelValue - 1, 2) * 100;
  const levelEndXP = Math.pow(levelValue, 2) * 100;
  // XP relativo ao nivel atual: a sidebar exibe `currentLevelXP / nextLevelXP`
  // como progresso dentro do nivel, e os valores absolutos nao variavam
  // conforme o usuario ganhava XP.
  const currentLevelXP = Math.max(0, xpValue - levelStartXP);
  const nextLevelXP = Math.max(0, levelEndXP - levelStartXP);
  const progressPercent =
    nextLevelXP > 0 ? Math.min(100, (currentLevelXP / nextLevelXP) * 100) : 100;

  const userLevel = {
    level: levelValue,
    xp: xpValue,
    total_xp: xpValue,
    coins: profile?.coins || 0,
    progress: progressPercent,
    rank: profile?.rank ?? { name: "Novato", color: "#94a3b8" },
    streak_days: profile?.streak_days ?? 0,
    current_xp: profile?.current_xp ?? xpValue,
  };

  return {
    profile,
    badges,
    gifts,
    unlockedAchievementIds: unlockedAchievementIds || new Set<string>(),
    userLevel,
    levelProgress: {
      currentLevel: levelValue,
      progress: progressPercent,
      currentLevelXP,
      nextLevelXP,
    },
    isLoading:
      loadingProfile || loadingBadges || loadingGifts || loadingAchievements,
    isError:
      isErrorProfile || isErrorBadges || isErrorGifts || isErrorAchievements,
    awardPoints: async (params: { xp: number; coins: number }) =>
      awardPointsMutation.mutateAsync(params),
    achievements: (badges || []) as RankBadge[],
    addXP: async (xpInput: number | { amount: number; reason: string }) => {
      const amount = typeof xpInput === "number" ? xpInput : xpInput.amount;
      return awardPointsMutation.mutateAsync({ xp: amount, coins: 0 });
    },
    unlockAchievement: async (badgeId: string) => {
      exigirGamificacaoAtiva();
      if (!userId) return;
      // SEG-04: o insert saiu do cliente. grant_user_achievement registra
      // a conquista do proprio chamador e paga a recompensa lendo
      // public.achievements no servidor — valor vindo do cliente nao
      // concede nada, e o INSERT da tabela ficou restrito ao backend.
      const { error } = await supabase.rpc("grant_user_achievement", {
        p_achievement_id: badgeId,
      });
      if (error) throw error;
      queryClient.invalidateQueries({
        queryKey: ["user_achievements", userId],
      });
    },
    // `user_levels.nexus_score` nasce em 0 (default da coluna) e nenhuma rotina
    // o recalcula. O `?? 85` antigo mostrava 85% sem calculo; trocar por 0 so
    // mudou o numero inventado (todo mundo passou a ver 0%). D35, sem resposta
    // do dono, prescreve "mostrar sem dados" - entao o valor e `null` quando a
    // conta ainda nao tem nota calculada.
    nexusScore: scoreCalculado(profile?.nexus_score),
    /** `false` quando `gamification_enabled` esta desligada no banco. */
    gamificacaoAtiva,
  };
};
