import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScanSearch } from "lucide-react";
import { useSeqScanHotspots } from "../hooks/useSeqScanHotspots";

const severityVariant: Record<string, "destructive" | "secondary" | "outline"> = {
  critical: "destructive",
  warning: "secondary",
  info: "outline",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function SeqScanHotspotsCard() {
  const { data, isLoading, error } = useSeqScanHotspots();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ScanSearch className="h-5 w-5 text-primary" />
          Hotspots de Seq Scan
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Tabelas grandes onde o Postgres continua fazendo varreduras sequenciais — candidatas prioritárias a índices.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive">
            Erro ao carregar hotspots: {(error as Error).message}
          </p>
        )}
        {!isLoading && data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhum hotspot detectado — todas as tabelas grandes estão bem indexadas. 🎉
          </p>
        )}
        {!isLoading && data && data.length > 0 && (
          <div className="overflow-x-auto">
            <ResponsiveTable
              data={data}
              keyExtractor={(row) => `${row.schema_name}.${row.table_name}`}
              ariaLabel="Tabelas com mais leitura sequencial"
              columns={[
                { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (row) => <>{row.table_name}</> },
                { key: "linhas", header: "Linhas", priority: 2, mobileLabel: "Linhas", render: (row) => <>{row.live_tuples.toLocaleString("pt-BR")}</> },
                { key: "tamanho", header: "Tamanho", priority: 3, mobileLabel: "Tamanho", render: (row) => <>{formatBytes(row.table_size_bytes)}</> },
                { key: "seq", header: "Seq Scans", priority: 2, mobileLabel: "Seq Scans", render: (row) => <>{row.seq_scan.toLocaleString("pt-BR")}</> },
                { key: "idx", header: "Idx Scans", priority: 3, mobileLabel: "Idx Scans", render: (row) => <>{row.idx_scan.toLocaleString("pt-BR")}</> },
                { key: "pct", header: "% Seq", priority: 1, mobileLabel: "% Seq", className: "font-semibold", render: (row) => <>{row.seq_ratio}%</> },
                { key: "media", header: "Média/scan", priority: 3, mobileLabel: "Média/scan", className: "text-muted-foreground", render: (row) => <>{row.avg_tuples_per_scan.toLocaleString("pt-BR")}</> },
                { key: "sev", header: "Severidade", priority: 1, render: (row) => <Badge variant={severityVariant[row.severity]} className="uppercase text-[10px]">{row.severity}</Badge> },
              ]}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
