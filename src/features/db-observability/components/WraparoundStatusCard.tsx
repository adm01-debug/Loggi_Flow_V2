import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Copy, Snowflake } from "lucide-react";
import { toast } from "sonner";
import { useWraparoundStatus } from "../hooks/useWraparoundStatus";
import { severityVariantDefault as severityVariant } from "./_severityHelpers";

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

export function WraparoundStatusCard() {
  const { data, isLoading, error } = useWraparoundStatus(30);

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Comando copiado");
  };

  const critical = data?.filter((d) => d.severity === "critical").length ?? 0;
  const warning = data?.filter((d) => d.severity === "warning").length ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Snowflake className="h-5 w-5 text-primary" />
            Wraparound / XID Age
          </CardTitle>
          <div className="flex gap-2">
            {critical > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                {critical} crítico(s)
              </Badge>
            )}
            {warning > 0 && <Badge>{warning} alerta(s)</Badge>}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Idade das transações por tabela vs. limite de autovacuum freeze.
        </p>
      </CardHeader>
      <CardContent>
        {(() => {
          if (isLoading) {
            return (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            );
          }
          if (error) {
            return (
              <p className="text-sm text-destructive">
                Erro ao carregar wraparound: {(error as Error).message}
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
                ariaLabel="Risco de wraparound de transação"
                columns={[
                  { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (row) => <>{row.schema_name}.{row.table_name}</> },
                  { key: "xid", header: "Idade XID", priority: 2, mobileLabel: "Idade XID", className: "tabular-nums", render: (row) => <>{row.xid_age.toLocaleString("pt-BR")}</> },
                  { key: "pct", header: "% do limite", priority: 1, mobileLabel: "% do limite", className: "tabular-nums", render: (row) => <>{row.pct_towards_wraparound}%</> },
                  { key: "tamanho", header: "Tamanho", priority: 3, mobileLabel: "Tamanho", className: "tabular-nums", render: (row) => <>{formatBytes(row.table_size_bytes)}</> },
                  {
                    key: "vacuum", header: "Último autovacuum", priority: 3, mobileLabel: "Último autovacuum", className: "text-xs text-muted-foreground",
                    render: (row) => <>{row.last_autovacuum ? new Date(row.last_autovacuum).toLocaleString("pt-BR") : "nunca"}</>,
                  },
                  { key: "sev", header: "Severidade", priority: 1, render: (row) => <Badge variant={severityVariant(row.severity)}>{row.severity}</Badge> },
                  {
                    key: "acao", header: "Ação", priority: 1,
                    render: (row) =>
                      row.severity !== "ok" ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1 h-7"
                          aria-label={`Copiar comando recomendado para ${row.table_name}`}
                          onClick={() => copy(row.recommendation)}
                        >
                          <Copy className="h-3 w-3" />
                          Copiar
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      ),
                  },
                ]}
              />
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
