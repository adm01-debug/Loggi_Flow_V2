import { supabase } from "@/integrations/supabase/client";
import { QUERY_STALE_TIME } from "@/lib/queryConfig";
import { useQuery } from "@tanstack/react-query";

/**
 * Itens de uma coleta (`coleta_itens`) ou de uma entrega (`entrega_itens`).
 *
 * Medido em 2026-12-17 cruzando `docs/contexto/supabase/snapshot.json` com o
 * código: as duas tabelas não tinham nenhuma referência em `src/` nem em
 * `supabase/functions/` — só o `types.ts` gerado. Quem gravava era a vinculação
 * vinda do Promo Champions (`loggi_vincular_coleta` recebe `p_itens jsonb`);
 * nenhuma tela mostrava o que foi coletado ou entregue, item a item.
 *
 * `champions_item_id` é o id do item no Promo Champions, não um id local: a
 * fonte do cadastro é de lá (docs/FONTE-DE-DADOS-CADASTROS.md), então a tela
 * mostra o código como veio.
 */

export type TabelaDeItens = "coleta_itens" | "entrega_itens";

export interface ItemDoRegistro {
  id: string;
  championsItemId: string;
  quantidade: number;
  pesoKg: number | null;
  criadoEm: string;
}

const COLUNA_DO_PAI: Record<TabelaDeItens, string> = {
  coleta_itens: "coleta_id",
  entrega_itens: "entrega_id",
};

export function useItensDoRegistro(
  tabela: TabelaDeItens,
  paiId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["itens-do-registro", tabela, paiId],
    enabled: Boolean(paiId),
    queryFn: async (): Promise<ItemDoRegistro[]> => {
      const { data, error } = await supabase
        .from(tabela)
        .select("id, champions_item_id, quantidade, peso_kg, criado_em")
        .eq(COLUNA_DO_PAI[tabela], paiId as string)
        .order("criado_em", { ascending: true })
        .limit(500);
      if (error) throw error;
      // O `types.ts` gerado traz `champions_item_id` e `criado_em` como
      // anulaveis; no banco ao vivo os dois sao NOT NULL
      // (docs/contexto/supabase/snapshot.json). O fallback existe so para o tipo
      // mais largo do gerado nao vazar `null` para a tela.
      return (data ?? []).map((l) => ({
        id: l.id,
        championsItemId: l.champions_item_id ?? "—",
        quantidade: Number(l.quantidade ?? 0),
        pesoKg: l.peso_kg === null ? null : Number(l.peso_kg),
        criadoEm: l.criado_em ?? "",
      }));
    },
    staleTime: QUERY_STALE_TIME.LOGS,
  });
}

export interface TotaisDosItens {
  linhas: number;
  quantidade: number;
  /** `null` quando nenhum item tem peso informado. */
  pesoKg: number | null;
}

/** Soma do que a ficha mostra no rodapé: linhas, peças e peso. */
export function totalizarItens(itens: ItemDoRegistro[]): TotaisDosItens {
  let quantidade = 0;
  let peso = 0;
  let temPeso = false;
  for (const item of itens) {
    quantidade += item.quantidade;
    if (item.pesoKg !== null) {
      peso += item.pesoKg;
      temPeso = true;
    }
  }
  return {
    linhas: itens.length,
    quantidade,
    pesoKg: temPeso ? peso : null,
  };
}
