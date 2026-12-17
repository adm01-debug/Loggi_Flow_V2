import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Activity, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTopQueries } from "../hooks/useTopQueries";
import { QueryDetailDialog } from "./QueryDetailDialog";

export function TopQueriesCard() {
  const { data, isLoading, error } = useTopQueries(10);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openDetail = (id: number) => {
    setSelectedId(id);
    setDialogOpen(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Top 10 Queries por Tempo Total
        </CardTitle>
        <CardDescription>
          Fonte: <code>pg_stat_statements</code>. Clique em uma linha para ver detalhes e sugestões.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {error && <p className="text-sm text-destructive">Erro ao carregar top queries.</p>}
        {data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Sem dados de <code>pg_stat_statements</code>.
          </p>
        )}
        {data && data.length > 0 && (
          <ResponsiveTable
            data={data}
            keyExtractor={(q) => String(q.queryid)}
            ariaLabel="Consultas mais pesadas"
            onRowClick={(q) => openDetail(Number(q.queryid))}
            rowClassName={() => "cursor-pointer hover:bg-muted/50"}
            columns={[
              { key: "query", header: "Query", priority: 1, className: "max-w-md truncate font-mono text-xs", render: (q) => <>{q.query_text}</> },
              { key: "chamadas", header: "Chamadas", priority: 2, mobileLabel: "Chamadas", headClassName: "text-right", className: "text-right tabular-nums", render: (q) => <>{q.calls}</> },
              { key: "media", header: "Média (ms)", priority: 1, headClassName: "text-right", className: "text-right tabular-nums", render: (q) => <>{Number(q.mean_exec_ms).toFixed(2)}</> },
              { key: "total", header: "Total (ms)", priority: 3, mobileLabel: "Total (ms)", headClassName: "text-right", className: "text-right tabular-nums", render: (q) => <>{Number(q.total_exec_ms).toFixed(0)}</> },
              { key: "max", header: "Máx (ms)", priority: 3, mobileLabel: "Máx (ms)", headClassName: "text-right", className: "text-right tabular-nums", render: (q) => <>{Number(q.max_exec_ms).toFixed(2)}</> },
              {
                key: "detalhe", header: "", priority: 1, headClassName: "w-10", className: "w-10",
                render: (q) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Ver detalhes da consulta ${q.queryid}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openDetail(Number(q.queryid));
                    }}
                  >
                    <Search className="h-3 w-3" />
                  </Button>
                ),
              },
            ]}
          />
        )}
      </CardContent>
      <QueryDetailDialog queryid={selectedId} open={dialogOpen} onOpenChange={setDialogOpen} />
    </Card>
  );
}
