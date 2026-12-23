import { useCotacoesFrete } from "@/hooks/logistics/useCotacoesFrete";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import { Loader2, Trash2, CheckCircle, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { EmptyState } from '@/components/common/EmptyState';
import { formatCurrency } from "@/lib/formatters";

export function CotacoesFreteManager() {
  const { cotacoes, isLoading, selectCotacao, deleteCotacao } = useCotacoesFrete();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (cotacoes.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Nenhuma cotação salva"
        description="As cotações salvas ao selecionar resultados aparecerão aqui"
      />
    );
  }

  // Etapa 152/153: no celular a cotacao vira cartao; valor, transportadora e
  // as acoes ficam visiveis, prazo e data vao para o detalhe.
  const colunas: ResponsiveColumn<(typeof cotacoes)[number]>[] = [
    {
      key: "transportadora",
      header: "Transportadora",
      priority: 1,
      mobileLabel: "Transportadora",
      render: (c) => <span className="font-medium">{c.transportadora?.nome_fantasia || "N/A"}</span>,
    },
    {
      key: "valor",
      header: "Valor",
      priority: 1,
      mobileLabel: "Valor",
      render: (c) => <span className="font-bold text-primary">{formatCurrency(c.valor)}</span>,
    },
    {
      key: "prazo",
      header: "Prazo",
      priority: 2,
      mobileLabel: "Prazo",
      render: (c) => <span>{c.prazo_dias ? `${c.prazo_dias} dias` : "-"}</span>,
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      mobileLabel: "Status",
      render: (c) =>
        c.selecionada ? (
          <Badge className="bg-success/10 text-success border-success/20 gap-1">
            <CheckCircle className="w-3 h-3" /> Selecionada
          </Badge>
        ) : (
          <Badge variant="outline">Pendente</Badge>
        ),
    },
    {
      key: "data",
      header: "Data",
      priority: 2,
      mobileLabel: "Data",
      render: (c) => (
        <span className="text-sm text-muted-foreground">
          {format(new Date(c.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
        </span>
      ),
    },
    {
      key: "acoes",
      header: "Ações",
      priority: 1,
      headClassName: "text-right",
      render: (c) => (
        <div className="flex justify-end gap-1">
          {!c.selecionada && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => selectCotacao.mutate({ id: c.id, entregaId: c.entrega_id })}
              disabled={selectCotacao.isPending}
            >
              Selecionar
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Excluir cotação de frete"
            className="text-destructive"
            onClick={() => deleteCotacao.mutate(c.id)}
            disabled={deleteCotacao.isPending}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ];

  // Group by entrega
  const grouped = cotacoes.reduce<Record<string, typeof cotacoes>>((acc, c) => {
    const key = c.entrega_id;
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([entregaId, items]) => {
        const entregaInfo = items[0]?.entrega;
        return (
          <Card key={entregaId}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Entrega: {entregaInfo?.numero_entrega || entregaId.slice(0, 8)}
                {entregaInfo?.endereco_entrega && (
                  <span className="text-muted-foreground font-normal text-xs">
                    — {entregaInfo.endereco_entrega}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveTable
                data={items}
                columns={colunas}
                keyExtractor={(c) => c.id}
                ariaLabel={`Cotações da entrega ${entregaInfo?.numero_entrega || entregaId.slice(0, 8)}`}
              />
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
