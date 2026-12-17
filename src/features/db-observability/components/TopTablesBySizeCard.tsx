import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { HardDrive } from "lucide-react";
import { useTopTablesBySize } from "../hooks/useTopTablesBySize";

function formatBytes(n: number) {
  if (!n) return "-";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

const severityVariant = (s: string): "destructive" | "default" | "outline" | "secondary" => {
  if (s === "critical") return "destructive";
  if (s === "warning") return "default";
  if (s === "info") return "outline";
  return "secondary";
};


export function TopTablesBySizeCard() {
  const { data, isLoading, error } = useTopTablesBySize(30);
  const totalGb =
    data?.reduce((acc, r) => acc + Number(r.total_bytes), 0) ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-primary" />
            Maiores Tabelas
          </CardTitle>
          <Badge variant="outline">Total: {formatBytes(totalGb)}</Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Ranking por tamanho (dados + índices + toast) e recomendação de ação.
        </p>
      </CardHeader>
      <CardContent>
        {(() => {
          if (isLoading) {
            return (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => (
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
            return <p className="text-sm text-muted-foreground">Sem dados.</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(row) => `${row.schema_name}.${row.table_name}`}
                ariaLabel="Maiores tabelas do banco"
                columns={[
                  { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (row) => <>{row.table_name}</> },
                  { key: "total", header: "Total", priority: 1, className: "tabular-nums font-medium", render: (row) => <>{formatBytes(row.total_bytes)}</> },
                  { key: "dados", header: "Dados", priority: 2, mobileLabel: "Dados", className: "tabular-nums", render: (row) => <>{formatBytes(row.table_bytes)}</> },
                  { key: "indices", header: "Índices", priority: 2, mobileLabel: "Índices", className: "tabular-nums", render: (row) => <>{formatBytes(row.indexes_bytes)}</> },
                  { key: "toast", header: "TOAST", priority: 3, mobileLabel: "TOAST", className: "tabular-nums", render: (row) => <>{formatBytes(row.toast_bytes)}</> },
                  { key: "linhas", header: "Linhas (est.)", priority: 3, mobileLabel: "Linhas (est.)", className: "tabular-nums", render: (row) => <>{row.estimated_rows.toLocaleString("pt-BR")}</> },
                  { key: "sev", header: "Severidade", priority: 1, render: (row) => <Badge variant={severityVariant(row.severity)}>{row.severity}</Badge> },
                  { key: "acao", header: "Ação", priority: 1, className: "text-xs text-muted-foreground", render: (row) => <>{row.recommendation}</> },
                ]}
              />
            </div>
          );
        })()}

      </CardContent>
    </Card>
  );
}
