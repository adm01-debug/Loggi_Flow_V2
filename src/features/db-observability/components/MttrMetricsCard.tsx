import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Timer } from "lucide-react";
import { useRemediationMttr } from "../hooks/useRemediationMttr";

const fmtHours = (h: number | null): string => {
  if (h == null) return "—";
  if (h < 1) return `${Math.round(h * 60)}min`;
  if (h < 48) return `${h.toFixed(1)}h`;
  return `${(h / 24).toFixed(1)}d`;
};

const rateVariant = (pct: number | null): "default" | "secondary" | "destructive" => {
  if (pct == null) return "secondary";
  if (pct >= 80) return "default";
  if (pct >= 50) return "secondary";
  return "destructive";
};

export function MttrMetricsCard() {
  const { data, isLoading, error } = useRemediationMttr();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Timer className="h-5 w-5 text-primary" />
          MTTR por Categoria (30d)
        </CardTitle>
        <CardDescription>
          Tempo médio de resolução, taxa de conclusão e volume por tipo de sugestão.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Calculando métricas…</p>}
        {error && <p className="text-sm text-destructive">Erro ao carregar MTTR.</p>}
        {data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma remediação nos últimos 30 dias.
          </p>
        )}
        {data && data.length > 0 && (
          <div className="overflow-x-auto">
            <ResponsiveTable
              data={data}
              keyExtractor={(row) => row.category}
              ariaLabel="Métricas de MTTR das propostas de índice"
              columns={[
                { key: "cat", header: "Categoria", priority: 1, className: "font-medium capitalize", render: (row) => <>{row.category}</> },
                { key: "aplicadas", header: "Aplicadas", priority: 2, mobileLabel: "Aplicadas", headClassName: "text-center", className: "text-center", render: (row) => <>{row.total_applied}</> },
                { key: "resolvidas", header: "Resolvidas", priority: 3, mobileLabel: "Resolvidas", headClassName: "text-center", className: "text-center text-green-600", render: (row) => <>{row.total_resolved}</> },
                { key: "pendentes", header: "Pendentes", priority: 2, mobileLabel: "Pendentes", headClassName: "text-center", className: "text-center text-amber-600", render: (row) => <>{row.total_pending}</> },
                {
                  key: "taxa", header: "Taxa", priority: 1, headClassName: "text-center", className: "text-center",
                  render: (row) => (
                    <Badge variant={rateVariant(row.resolution_rate_pct)}>
                      {row.resolution_rate_pct != null ? `${row.resolution_rate_pct}%` : "—"}
                    </Badge>
                  ),
                },
                { key: "mttr", header: "MTTR", priority: 1, headClassName: "text-center", className: "text-center font-mono text-xs", render: (row) => <>{fmtHours(row.mttr_hours)}</> },
                { key: "p50", header: "p50", priority: 3, mobileLabel: "p50", headClassName: "text-center", className: "text-center font-mono text-xs text-muted-foreground", render: (row) => <>{fmtHours(row.mttr_p50_hours)}</> },
                { key: "p95", header: "p95", priority: 3, mobileLabel: "p95", headClassName: "text-center", className: "text-center font-mono text-xs text-muted-foreground", render: (row) => <>{fmtHours(row.mttr_p95_hours)}</> },
              ]}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
