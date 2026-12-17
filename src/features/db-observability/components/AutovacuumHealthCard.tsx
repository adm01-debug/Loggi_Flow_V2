import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, Copy } from "lucide-react";
import { toast } from "sonner";
import { useAutovacuumHealth } from "../hooks/useAutovacuumHealth";
import { severityVariantMuted as severityVariant } from "./_severityHelpers";

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

export function AutovacuumHealthCard() {
  const { data, isLoading, error } = useAutovacuumHealth(50);

  const criticalCount = (data ?? []).filter((r) => r.severity === "critical").length;

  const copyDdl = (ddl: string) => {
    navigator.clipboard.writeText(ddl);
    toast.success("Comando copiado");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Saúde do Autovacuum
          </div>
          {criticalCount > 0 && (
            <Badge variant="destructive">{criticalCount} crítico(s)</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {(() => {
          if (isLoading) {
            return (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            );
          }
          if (error) {
            return <p className="text-sm text-destructive">Erro: {(error as Error).message}</p>;
          }
          const rows = data ?? [];
          if (rows.length === 0) {
            return <p className="text-sm text-muted-foreground">Todas as tabelas estão saudáveis.</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={rows}
                keyExtractor={(r) => `${r.schema_name}.${r.table_name}`}
                ariaLabel="Saúde do autovacuum"
                columns={[
                  { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (r) => <>{r.table_name}</> },
                  { key: "vivas", header: "Vivas", priority: 2, mobileLabel: "Vivas", render: (r) => <>{r.live_tuples.toLocaleString("pt-BR")}</> },
                  { key: "mortas", header: "Mortas", priority: 1, render: (r) => <>{r.dead_tuples.toLocaleString("pt-BR")}</> },
                  { key: "pct", header: "% Morta", priority: 1, mobileLabel: "% Morta", render: (r) => <>{r.dead_pct}%</> },
                  { key: "vacuum", header: "Último vacuum", priority: 3, mobileLabel: "Último vacuum", className: "text-xs", render: (r) => <>{fmtDate(r.last_autovacuum ?? r.last_vacuum)}</> },
                  { key: "dias", header: "Dias", priority: 2, mobileLabel: "Dias", render: (r) => <>{r.days_since_vacuum ?? "—"}</> },
                  { key: "sev", header: "Severidade", priority: 1, render: (r) => <Badge variant={severityVariant(r.severity)}>{r.severity}</Badge> },
                  {
                    key: "acao", header: "Ação", priority: 1,
                    render: (r) =>
                      r.recommended_action !== "sem ação" ? (
                        <button
                          onClick={() => copyDdl(r.recommended_action)}
                          aria-label={`Copiar comando recomendado para ${r.table_name}`}
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <Copy className="h-3 w-3" /> copiar
                        </button>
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
