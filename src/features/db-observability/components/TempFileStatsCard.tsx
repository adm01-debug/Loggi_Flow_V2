import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { HardDrive } from "lucide-react";
import { useTempFileStats } from "../hooks/useTempFileStats";
import { severityVariantExtended as sevVariant } from "./_severityHelpers";

const fmtBytes = (b: number) => {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
};

export function TempFileStatsCard() {
  const { data, isLoading, error } = useTempFileStats(20);

  const dbRow = data?.find((r) => r.scope === "database");
  const queries = data?.filter((r) => r.scope === "query") ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="h-5 w-5 text-primary" />
          Disk spill (temp files)
          {dbRow && (
            <Badge variant={sevVariant(dbRow.severity)} className="ml-auto">
              {fmtBytes(dbRow.temp_bytes)}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {(() => {
          if (isLoading) {
            return (
              <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            );
          }
          if (error) {
            return <p className="text-sm text-destructive">Erro: {(error as Error).message}</p>;
          }
          return (
            <>
              {dbRow && (
                <div className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{dbRow.temp_files.toLocaleString()}</span> arquivos temporários acumulados desde o último reset. {dbRow.recommendation}
                </div>
              )}

              {queries.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma query com spill significativo detectada.</p>
              ) : (
                <div className="overflow-x-auto">
                  <ResponsiveTable
                    data={queries}
                    keyExtractor={(q) => q.identifier}
                    ariaLabel="Queries com spill em arquivos temporários"
                    columns={[
                      { key: "id", header: "Query ID", priority: 2, mobileLabel: "Query ID", className: "font-mono text-xs", render: (q) => q.identifier },
                      { key: "spill", header: "Spill", priority: 1, className: "text-xs font-mono", render: (q) => fmtBytes(q.temp_bytes) },
                      { key: "chamadas", header: "Chamadas", priority: 3, mobileLabel: "Chamadas", className: "text-xs", render: (q) => q.calls?.toLocaleString() ?? "—" },
                      { key: "media", header: "Média", priority: 3, mobileLabel: "Média", className: "text-xs", render: (q) => (q.mean_exec_ms != null ? `${q.mean_exec_ms.toFixed(1)}ms` : "—") },
                      { key: "query", header: "Query", priority: 1, className: "max-w-md truncate font-mono text-xs", render: (q) => q.query_text },
                      { key: "sev", header: "Severidade", priority: 1, render: (q) => <Badge variant={sevVariant(q.severity)}>{q.severity}</Badge> },
                    ]}
                  />
                </div>
              )}
            </>
          );
        })()}
      </CardContent>
    </Card>
  );
}
