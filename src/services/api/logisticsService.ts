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

export interface EntregaParaCotacao {
  id: string;
  numero_entrega: string;
  endereco_entrega: string;
  status: string | null;
}

export interface NovaCotacaoFrete {
  entrega_id: string;
  transportadora_id: string;
  valor: number;
  prazo_dias: number | null;
  observacoes?: string | null;
  /** Etapa 047: `Distance` da resposta da transportadora, em km. */
  distancia_km?: number | null;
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

  // Etapa 086: o passo "despachar" do fluxo de cotacao existia no hook
  // (`selectAndAdvance` leva a `despachar`) mas nao gravava nada. A cotacao
  // do banco pertence a uma entrega, entao o despacho escolhe a entrega que
  // recebe a transportadora selecionada.
  async fetchEntregasParaCotacao(): Promise<EntregaParaCotacao[]> {
    const { data } = await BaseService.call(
      () =>
        supabase
          .from("entregas")
          .select("id, numero_entrega, endereco_entrega, status")
          .in("status", [
            "aguardando_producao",
            "pronto_despacho",
            "cotacao_frete",
            "nf_emitida",
          ])
          .order("created_at", { ascending: false })
          .limit(200),
      { category: "entregas", message: "Buscar entregas para cotacao" },
    );

    return (data ?? []) as EntregaParaCotacao[];
  },

  async createCotacao(nova: NovaCotacaoFrete): Promise<string> {
    await BaseService.call(
      () =>
        supabase
          .from("cotacoes_frete")
          .update({ selecionada: false })
          .eq("entrega_id", nova.entrega_id),
      { category: "cotacoes_frete", message: "Desmarcar cotacoes da entrega" },
    );

    const { data, count } = await BaseService.call(
      () =>
        supabase
          .from("cotacoes_frete")
          .insert({ ...nova, selecionada: true }, { count: "exact" })
          .select("id")
          .maybeSingle(),
      { category: "cotacoes_frete", message: "Registrar cotacao do despacho" },
    );

    assertGravou(count, "Registrar a cotacao do despacho");
    // Etapa 098: o id criado alimenta a tela de conclusao do fluxo.
    const criada = data as { id?: string } | null;
    if (!criada?.id) {
      throw new Error("A cotacao nao foi registrada");
    }
    return criada.id;
  },

  async deleteCotacao(id: string): Promise<void> {
    const { count } = await BaseService.call(
      () => supabase.from("cotacoes_frete").delete({ count: "exact" }).eq("id", id),
      { category: "cotacoes_frete", message: "Excluir cotacao" },
    );

    assertGravou(count, "Excluir a cotação");
  },
};
