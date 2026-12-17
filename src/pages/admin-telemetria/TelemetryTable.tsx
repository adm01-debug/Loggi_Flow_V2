import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity } from "lucide-react";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { formatDuration } from "./TelemetryStatsCards";

interface TelemetryRow {
  id: string;
  operation: string;
  table_name: string | null;
  rpc_name: string | null;
  duration_ms: number;
  record_count: number | null;
  query_limit: number | null;
  query_offset: number | null;
  count_mode: string | null;
  severity: string;
  error_message: string | null;
  user_id: string | null;
  created_at: string;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    day: "2-digit", month: "2-digit",
  });
}

function getSeverityBadge(severity: string) {
  switch (severity) {
    case "very_slow":
      return <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-[10px]">🔴 Muito Lenta</Badge>;
    case "slow":
      return <Badge className="bg-warning/20 text-warning border-warning/30 text-[10px]">🟡 Lenta</Badge>;
    case "error":
      return <Badge className="bg-destructive/20 text-destructive border-destructive/30 text-[10px]">❌ Erro</Badge>;
    default:
      return <Badge variant="secondary" className="text-[10px]">{severity}</Badge>;
  }
}

interface TelemetryTableProps {
  rows: TelemetryRow[];
  isLoading: boolean;
}

export function TelemetryTable({ rows, isLoading }: TelemetryTableProps) {
  return (
    <Card>
      <CardContent className="p-0">
        {(() => {
          if (isLoading) {
            return (
              <div className="p-4 space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            );
          }
          if (rows.length === 0) {
            return (
              <div className="text-center py-16 text-muted-foreground">
                <Activity className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Nenhuma query lenta registrada</p>
                <p className="text-sm mt-1">Isso é bom! O sistema está performando bem.</p>
              </div>
            );
          }
          return (
          <ResponsiveTable
            data={rows}
            keyExtractor={(row) => row.id}
            ariaLabel="Queries lentas registradas"
            columns={[
              { key: "quando", header: "Quando", priority: 2, mobileLabel: "Quando", className: "text-xs text-muted-foreground whitespace-nowrap font-mono", render: (row) => <>{formatTime(row.created_at)}</> },
              { key: "operacao", header: "Operação", priority: 2, mobileLabel: "Operação", render: (row) => <Badge variant="outline" className="text-[10px] font-mono">{row.operation}</Badge> },
              { key: "tabela", header: "Tabela/RPC", priority: 1, className: "font-mono text-xs font-medium", render: (row) => <>{row.rpc_name || row.table_name || "-"}</> },
              {
                key: "duracao", header: "Duração", priority: 1, headClassName: "text-right", className: "text-right font-mono font-bold tabular-nums",
                render: (row) => {
                  let cls = "";
                  if (row.duration_ms >= 8000) cls = "text-destructive";
                  else if (row.duration_ms >= 3000) cls = "text-warning";
                  return <span className={cls}>{formatDuration(row.duration_ms)}</span>;
                },
              },
              { key: "records", header: "Records", priority: 3, mobileLabel: "Records", headClassName: "text-right", className: "text-right font-mono text-xs tabular-nums", render: (row) => <>{row.record_count ?? "-"}</> },
              { key: "limit", header: "Limit", priority: 3, mobileLabel: "Limit", headClassName: "text-right", className: "text-right font-mono text-xs tabular-nums text-muted-foreground", render: (row) => <>{row.query_limit ?? "-"}</> },
              { key: "offset", header: "Offset", priority: 3, mobileLabel: "Offset", headClassName: "text-right", className: "text-right font-mono text-xs tabular-nums text-muted-foreground", render: (row) => <>{row.query_offset ?? "-"}</> },
              { key: "count", header: "Count", priority: 3, mobileLabel: "Count", className: "text-xs text-muted-foreground", render: (row) => <>{row.count_mode || "-"}</> },
              { key: "severidade", header: "Severidade", priority: 1, render: (row) => getSeverityBadge(row.severity) },
            ]}
          />
          );
        })()}
      </CardContent>
    </Card>
  );
}

export type { TelemetryRow };
