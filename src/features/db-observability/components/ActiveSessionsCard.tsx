import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, AlertTriangle } from "lucide-react";
import { useActiveSessions } from "../hooks/useActiveSessions";
import { severityVariantDefault as severityVariant } from "./_severityHelpers";

const stateLabel: Record<string, string> = {
  active: "Ativo",
  idle: "Ocioso",
  "idle in transaction": "Ocioso em transação",
  "idle in transaction (aborted)": "Ocioso (abortado)",
  "fastpath function call": "Fastpath",
  disabled: "Desabilitado",
  unknown: "Desconhecido",
};

const fmtSec = (n: number | null) => {
  if (n == null) return "-";
  if (n < 60) return `${n.toFixed(1)}s`;
  if (n < 3600) return `${(n / 60).toFixed(1)}min`;
  return `${(n / 3600).toFixed(1)}h`;
};

export function ActiveSessionsCard() {
  const { data, isLoading, error } = useActiveSessions();

  const critical = data?.filter((d) => d.severity === "critical").length ?? 0;
  const total =
    data?.reduce((acc, r) => acc + Number(r.session_count), 0) ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-primary" />
            Sessões Ativas
          </CardTitle>
          <div className="flex gap-2">
            <Badge variant="outline">{total} conexão(ões)</Badge>
            {critical > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                {critical} crítico(s)
              </Badge>
            )}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Distribuição de conexões por estado e evento de espera.
        </p>
      </CardHeader>
      <CardContent>
        {(() => {
          if (isLoading) {
            return (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            );
          }
          if (error) {
            return (
              <p className="text-sm text-destructive">
                Erro: {(error as Error).message}
              </p>
            );
          }
          if (!data?.length) {
            return (
              <p className="text-sm text-muted-foreground">
                Sem sessões ativas no momento.
              </p>
            );
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(row, i) => `${row.state}-${row.wait_event_type}-${i}`}
                ariaLabel="Sessões ativas no banco"
                columns={[
                  { key: "estado", header: "Estado", priority: 1, render: (row) => <>{stateLabel[row.state] ?? row.state}</> },
                  { key: "evento", header: "Evento", priority: 2, mobileLabel: "Evento", className: "text-xs text-muted-foreground", render: (row) => <>{row.wait_event_type}</> },
                  { key: "conexoes", header: "Conexões", priority: 1, className: "tabular-nums font-medium", render: (row) => <>{row.session_count}</> },
                  { key: "query", header: "Query mais antiga", priority: 2, mobileLabel: "Query mais antiga", className: "tabular-nums", render: (row) => <>{fmtSec(row.longest_query_seconds)}</> },
                  { key: "transacao", header: "Transação mais antiga", priority: 3, mobileLabel: "Transação mais antiga", className: "tabular-nums", render: (row) => <>{fmtSec(row.longest_xact_seconds)}</> },
                  { key: "sev", header: "Severidade", priority: 1, render: (row) => <Badge variant={severityVariant(row.severity)}>{row.severity}</Badge> },
                ]}
              />
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
