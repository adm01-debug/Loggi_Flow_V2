import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Gauge } from "lucide-react";
import { useCacheHitRatios } from "../hooks/useCacheHitRatios";

const sevVariant = (s: string): "destructive" | "default" | "secondary" | "outline" => {
  if (s === "critical") return "destructive";
  if (s === "warning") return "default";
  if (s === "info") return "secondary";
  return "outline";
};


const fmtBytes = (b: number) => {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(1)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
};

const pct = (r: number) => `${(r * 100).toFixed(2)}%`;

export function CacheHitRatioCard() {
  const { data, isLoading, error } = useCacheHitRatios();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-primary" />
          Cache-hit ratio por tabela
          {data && data.length > 0 && (
            <Badge variant="secondary" className="ml-auto">{data.length}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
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
          if (!data || data.length === 0) {
            return (
              <p className="text-sm text-muted-foreground">
                Todas as tabelas monitoradas estão com cache-hit ≥ 99%.
              </p>
            );
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(r) => `${r.schema_name}.${r.table_name}`}
                ariaLabel="Taxa de acerto de cache por tabela"
                columns={[
                  { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (r) => r.table_name },
                  { key: "cache", header: "Cache Total", priority: 1, render: (r) => <Badge variant={sevVariant(r.severity)}>{pct(r.combined_hit_ratio)}</Badge> },
                  { key: "heap", header: "Heap", priority: 2, mobileLabel: "Heap", className: "text-xs", render: (r) => pct(r.heap_hit_ratio) },
                  { key: "indice", header: "Índice", priority: 2, mobileLabel: "Índice", className: "text-xs", render: (r) => pct(r.idx_hit_ratio) },
                  { key: "tamanho", header: "Tamanho", priority: 3, mobileLabel: "Tamanho", className: "text-xs text-muted-foreground", render: (r) => fmtBytes(r.table_size_bytes) },
                  { key: "recomendacao", header: "Recomendação", priority: 2, mobileLabel: "Recomendação", className: "text-xs max-w-sm", render: (r) => r.recommendation },
                ]}
              />
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}

