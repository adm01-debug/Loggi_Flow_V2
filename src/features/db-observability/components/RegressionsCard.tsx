import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { AlertTriangle, TrendingDown } from "lucide-react";
import { useDbRegressions } from "../hooks/useDbRegressions";
import { severityOf } from "../types";

export function RegressionsCard() {
  const { data, isLoading, error } = useDbRegressions();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-destructive" />
          Regressões de Query
        </CardTitle>
        <CardDescription>
          Queries com tempo médio {'>'} 50% acima do baseline diário.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {error && (
          <p className="text-sm text-destructive">Erro ao carregar regressões.</p>
        )}
        {data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma regressão detectada — banco saudável.
          </p>
        )}
        {data && data.length > 0 && (
          <ResponsiveTable
            data={data}
            keyExtractor={(r) => String(r.queryid)}
            ariaLabel="Regressões de performance por query"
            columns={[
              { key: "queryid", header: "Query ID", priority: 2, mobileLabel: "Query ID", className: "font-mono text-xs", render: (r) => r.queryid },
              { key: "query", header: "Query", priority: 1, className: "max-w-md truncate font-mono text-xs", render: (r) => r.query_text },
              { key: "baseline", header: "Baseline (ms)", priority: 3, mobileLabel: "Baseline (ms)", className: "text-right tabular-nums", render: (r) => Number(r.baseline_mean_ms).toFixed(1) },
              { key: "atual", header: "Atual (ms)", priority: 2, mobileLabel: "Atual (ms)", className: "text-right tabular-nums", render: (r) => Number(r.current_mean_ms).toFixed(1) },
              {
                key: "regressao", header: "Regressão", priority: 1, className: "text-right", headClassName: "text-right",
                render: (r) => {
                  const sev = severityOf(Number(r.regression_pct));
                  let badgeVariant: "destructive" | "secondary" | "outline" = "outline";
                  if (sev === "critical") badgeVariant = "destructive";
                  else if (sev === "warning") badgeVariant = "secondary";
                  return (
                    <Badge variant={badgeVariant} className="gap-1">
                      {sev === "critical" && <AlertTriangle className="h-3 w-3" />}
                      +{Number(r.regression_pct).toFixed(0)}%
                    </Badge>
                  );
                },
              },
            ]}
          />
        )}
      </CardContent>
    </Card>
  );
}
