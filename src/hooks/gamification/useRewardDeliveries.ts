import { useAuth } from "@/hooks/auth/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { textoDeFalha } from "@/lib/mensagensErro";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** purchase_reward grava 'purchased'; 'pending' é o default da coluna. */
export const STATUS_PENDENTES_ENTREGA = ["purchased", "pending"] as const;
export const STATUS_ENTREGUE = "delivered";

export interface RewardDelivery {
  id: string;
  user_id: string;
  reward_item_id: string;
  coins_spent: number;
  status: string;
  created_at: string;
  redeemed_at: string | null;
  delivered_by: string | null;
  delivery_note: string | null;
  reward_item: { name: string; icon: string; rarity: string } | null;
  comprador: string;
  entregador: string | null;
}

export const REWARD_DELIVERIES_KEY = ["reward-deliveries"] as const;

export function isPendenteEntrega(status: string): boolean {
  return (STATUS_PENDENTES_ENTREGA as readonly string[]).includes(status);
}

type PurchaseRow = Omit<RewardDelivery, "comprador" | "entregador">;

/** Compras da loja para o gestor: pendentes de entrega e entregues, mais novas primeiro. */
export function useRewardDeliveries(enabled: boolean) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: REWARD_DELIVERIES_KEY,
    enabled,
    staleTime: QUERY_STALE_TIME.DYNAMIC,
    queryFn: async (): Promise<RewardDelivery[]> => {
      const { data, error } = await supabase
        .from("reward_purchases")
        .select("*, reward_item:reward_items(name, icon, rarity)")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      const rows = (data ?? []) as unknown as PurchaseRow[];

      const ids = Array.from(
        new Set(
          rows
            .flatMap((r) => [r.user_id, r.delivered_by])
            .filter((v): v is string => !!v),
        ),
      );
      const nomes = new Map<string, string>();
      if (ids.length > 0) {
        const { data: perfis, error: perfisError } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", ids)
          .limit(ids.length);
        if (perfisError) throw perfisError;
        for (const p of perfis ?? []) {
          nomes.set(p.id, p.full_name || p.email || "Sem nome");
        }
      }

      return rows.map((r) => ({
        ...r,
        comprador: nomes.get(r.user_id) ?? "Colaborador",
        entregador: r.delivered_by ? (nomes.get(r.delivered_by) ?? null) : null,
      }));
    },
  });

  const marcarEntregue = useMutation({
    mutationFn: async ({
      id,
      observacao,
    }: {
      id: string;
      observacao: string;
    }) => {
      const nota = observacao.trim();
      const { error, count } = await supabase
        .from("reward_purchases")
        .update(
          {
            status: STATUS_ENTREGUE,
            redeemed_at: new Date().toISOString(),
            delivered_by: user?.id ?? null,
            delivery_note: nota === "" ? null : nota,
          },
          { count: "exact" },
        )
        .eq("id", id)
        .in("status", [...STATUS_PENDENTES_ENTREGA]);
      if (error) throw error;
      assertGravou(count, "Marcar prêmio como entregue");
    },
    onSuccess: () => {
      toast.success("Prêmio marcado como entregue");
      qc.invalidateQueries({ queryKey: REWARD_DELIVERIES_KEY });
      qc.invalidateQueries({ queryKey: ["reward-purchases"] });
    },
    onError: (e: Error) =>
      toast.error(textoDeFalha("marcar a premiação como entregue", e)),
  });

  const compras = query.data ?? [];
  return {
    pendentes: compras.filter((c) => isPendenteEntrega(c.status)),
    entregues: compras.filter((c) => c.status === STATUS_ENTREGUE),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error as Error | null,
    marcarEntregue,
  };
}
