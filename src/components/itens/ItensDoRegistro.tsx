import { Package, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import { EmptyState } from "@/components/common/EmptyState";
import {
  useItensDoRegistro,
  totalizarItens,
  type ItemDoRegistro,
  type TabelaDeItens,
} from "@/hooks/logistics/useItensDoRegistro";
import { descreverFalha } from "@/lib/mensagensErro";

const COLUNAS: ResponsiveColumn<ItemDoRegistro>[] = [
  {
    key: "item",
    header: "Item (Promo Champions)",
    priority: 1,
    render: (i) => (
      <span className="font-mono text-xs">{i.championsItemId}</span>
    ),
  },
  {
    key: "quantidade",
    header: "Quantidade",
    priority: 1,
    render: (i) => (
      <span className="tabular-nums">
        {i.quantidade.toLocaleString("pt-BR")}
      </span>
    ),
  },
  {
    key: "peso",
    header: "Peso (kg)",
    priority: 2,
    render: (i) => (
      <span className="tabular-nums">
        {i.pesoKg === null ? "—" : i.pesoKg.toLocaleString("pt-BR")}
      </span>
    ),
  },
];

interface ItensDoRegistroProps {
  tabela: TabelaDeItens;
  /** `coleta_id` ou `entrega_id`, conforme a tabela. */
  paiId: string | null | undefined;
}

/**
 * O que foi coletado/entregue, item a item (`coleta_itens` / `entrega_itens`).
 *
 * Antes desta leitura as duas tabelas eram só escrita: a vinculação do Promo
 * Champions gravava os itens e nenhuma tela mostrava. Sem isso, divergência
 * entre o pedido e o coletado só aparecia no banco.
 */
export function ItensDoRegistro({ tabela, paiId }: ItensDoRegistroProps) {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useItensDoRegistro(tabela, paiId);
  const totais = totalizarItens(data ?? []);
  const rotulo = tabela === "coleta_itens" ? "coleta" : "entrega";

  if (isLoading) {
    return (
      <p className="p-6 text-sm text-muted-foreground">Carregando itens…</p>
    );
  }

  if (isError) {
    return (
      <p className="p-6 text-sm text-destructive">
        Não foi possível ler os itens.{" "}
        {descreverFalha(error, `ler os itens da ${rotulo}`)}
      </p>
    );
  }

  if (totais.linhas === 0) {
    return (
      <EmptyState
        icon={Package}
        title="Nenhum item vinculado"
        description={`Os itens chegam com a vinculação do Promo Champions. Esta ${rotulo} ainda não tem nenhum.`}
        size="sm"
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {totais.linhas} {totais.linhas === 1 ? "item" : "itens"} ·{" "}
          {totais.quantidade.toLocaleString("pt-BR")} peça(s)
          {totais.pesoKg !== null &&
            ` · ${totais.pesoKg.toLocaleString("pt-BR")} kg`}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label={`Recarregar itens da ${rotulo}`}
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
        </Button>
      </div>
      <ResponsiveTable
        data={data ?? []}
        columns={COLUNAS}
        ariaLabel={`Itens da ${rotulo}`}
        keyExtractor={(i) => i.id}
      />
    </div>
  );
}

export default ItensDoRegistro;
