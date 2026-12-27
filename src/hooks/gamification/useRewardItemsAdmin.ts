import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { textoDeFalha } from "@/lib/mensagensErro";

export interface RewardItem {
  id: string;
  name: string;
  description: string;
  coins_cost: number;
  category: string;
  icon: string;
  rarity: string;
  available: boolean;
  stock: number | null;
}

export type RewardItemDados = Omit<RewardItem, "id">;

// Recusa de regra de negócio: tentar de novo não adianta, vai o texto puro.
const JA_RESGATADO =
  "Este prêmio já foi resgatado e excluí-lo apagaria o histórico. Deixe-o desativado.";

export interface SalvarPremio {
  /** Item como estava quando o gestor começou a editar; `null` = cadastro novo. */
  atual: RewardItem | null;
  dados: RewardItemDados;
}

/** Cadastro dos prêmios da loja. A RLS só deixa `admin` gravar em `reward_items`. */
export function useRewardItemsAdmin() {
  const qc = useQueryClient();
  const recarregar = () => {
    // Chaves do catálogo: LojaRecompensas e useGamification.
    qc.invalidateQueries({ queryKey: ["reward-items"] });
    qc.invalidateQueries({ queryKey: ["reward_items"] });
  };

  const salvar = useMutation({
    mutationFn: async ({ atual, dados }: SalvarPremio) => {
      if (!atual) {
        const { error } = await supabase
          .from("reward_items")
          .insert(dados)
          .select("id")
          .single();
        if (error) throw error;
        return "Prêmio cadastrado";
      }

      // Só vai o que o gestor mudou: um resgate feito durante a edição baixa
      // `stock` e `available`, e reenviar o valor antigo desfaria a baixa.
      const mudancas: Partial<RewardItemDados> = Object.fromEntries(
        Object.entries(dados).filter(
          ([campo, valor]) => atual[campo as keyof RewardItemDados] !== valor,
        ),
      );
      if (Object.keys(mudancas).length === 0) return null;

      let update = supabase
        .from("reward_items")
        .update(mudancas, { count: "exact" })
        .eq("id", atual.id);
      if ("stock" in mudancas) {
        update =
          atual.stock === null
            ? update.is("stock", null)
            : update.eq("stock", atual.stock);
      }
      const { error, count } = await update;
      if (error) throw error;
      assertGravou(
        count,
        "stock" in mudancas
          ? "Salvar o prêmio (o estoque pode ter mudado por um resgate)"
          : "Salvar o prêmio",
      );
      return "Prêmio atualizado";
    },
    onSuccess: (mensagem) => {
      if (mensagem) toast.success(mensagem);
    },
    onError: (e: Error) => toast.error(textoDeFalha("salvar o prêmio", e)),
    onSettled: recarregar,
  });

  const excluir = useMutation({
    mutationFn: async (id: string) => {
      // `reward_purchases` referencia o item com ON DELETE CASCADE e não há
      // `deleted_at`: excluir um prêmio já resgatado apagaria o histórico.
      const { error: erroResgates, count: resgates } = await supabase
        .from("reward_purchases")
        .select("id", { count: "exact", head: true })
        .eq("reward_item_id", id);
      if (erroResgates) throw erroResgates;
      if (resgates !== 0) throw new Error(JA_RESGATADO);
      // Só exclui desativado: ninguém resgata entre a conferência e o DELETE.
      const { error, count } = await supabase
        .from("reward_items")
        .delete({ count: "exact" })
        .eq("id", id)
        .eq("available", false);
      if (error) throw error;
      assertGravou(count, "Excluir o prêmio");
    },
    onSuccess: () => toast.success("Prêmio excluído"),
    onError: (e: Error) =>
      toast.error(
        e.message === JA_RESGATADO
          ? e.message
          : textoDeFalha("excluir o prêmio", e),
      ),
    onSettled: recarregar,
  });

  return { salvar, excluir };
}
