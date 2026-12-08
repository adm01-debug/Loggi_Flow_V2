import { supabase } from "@/integrations/supabase/client";
import { assertGravou } from "@/lib/conflitoVersao";
import { BaseService } from "@/services/base/BaseService";

export interface CotacaoFrete {
  id: string;
  entrega_id: string;
  transportadora_id: string;
  valor: number;
  prazo_dias: number | null;
  observacoes: string | null;
  selecionada: boolean | null;
  created_at: string;
  transportadora?: { nome_fantasia: string | null };
  entrega?: { numero_entrega: string; endereco_entrega: string };
}

export const logisticsService = {
  async fetchCotacoes(): Promise<CotacaoFrete[]> {
    const { data } = await BaseService.call(
      () =>
        supabase
          .from("cotacoes_frete")
          .select(
            `
        *,
        transportadora:transportadoras(nome_fantasia),
        entrega:entregas(numero_entrega, endereco_entrega)
      `,
          )
          .order("created_at", { ascending: false })
          .limit(200),
      { category: "cotacoes_frete", message: "Buscar cotacoes de frete" },
    );

    return data as CotacaoFrete[];
  },

  async selectCotacao(id: string, entregaId: string): Promise<void> {
    await BaseService.call(
      () =>
        supabase
          .from("cotacoes_frete")
          .update({ selecionada: false })
          .eq("entrega_id", entregaId),
      { category: "cotacoes_frete", message: "Desmarcar cotacoes da entrega" },
    );

    const { count } = await BaseService.call(
      () =>
        supabase
          .from("cotacoes_frete")
          .update({ selecionada: true }, { count: "exact" })
          .eq("id", id),
      { category: "cotacoes_frete", message: "Selecionar cotacao" },
    );

    assertGravou(count, "Selecionar a cotação");
  },

  async deleteCotacao(id: string): Promise<void> {
    const { count } = await BaseService.call(
      () => supabase.from("cotacoes_frete").delete({ count: "exact" }).eq("id", id),
      { category: "cotacoes_frete", message: "Excluir cotacao" },
    );

    assertGravou(count, "Excluir a cotação");
  },
};
