import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Copy, Layers } from "lucide-react";
import { toast } from "sonner";
import { useDuplicateIndexes } from "../hooks/useDuplicateIndexes";
import { severityVariantDefault as sevVariant } from "./_severityHelpers";

const fmtBytes = (b: number) => {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
};

export function DuplicateIndexesCard() {
  const { data, isLoading, error } = useDuplicateIndexes(30);

  const totalReclaim = data?.reduce((acc, r) => acc + r.drop_size_bytes, 0) ?? 0;

  const copy = (ddl: string) => {
    navigator.clipboard.writeText(ddl);
    toast.success("DDL copiado");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-primary" />
          Índices duplicados / redundantes
          {data && data.length > 0 && (
            <Badge variant="secondary" className="ml-auto">
              {data.length} · recuperável {fmtBytes(totalReclaim)}
            </Badge>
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
            return <p className="text-sm text-muted-foreground">Nenhum índice duplicado ou redundante detectado.</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(r, i) => `${r.keep_index}-${r.drop_index}-${i}`}
                ariaLabel="Índices duplicados por tabela"
                columns={[
                  { key: "tabela", header: "Tabela", priority: 1, className: "font-mono text-xs", render: (r) => r.table_name },
                  {
                    key: "manter", header: "Manter", priority: 2, mobileLabel: "Manter", className: "font-mono text-xs",
                    render: (r) => (
                      <>
                        {r.keep_index}
                        <div className="text-muted-foreground">({r.keep_columns}) · {r.keep_scans} scans</div>
                      </>
                    ),
                  },
                  {
                    key: "remover", header: "Remover", priority: 1, mobileLabel: "Remover", className: "font-mono text-xs",
                    render: (r) => (
                      <>
                        {r.drop_index}
                        <div className="text-muted-foreground">({r.drop_columns}) · {r.drop_scans} scans</div>
                      </>
                    ),
                  },
                  {
                    key: "relacao", header: "Relação", priority: 2, mobileLabel: "Relação",
                    render: (r) => (
                      <Badge variant="outline" className="text-xs">
                        {r.relationship === "exact_duplicate" ? "duplicado" : "prefixo"}
                      </Badge>
                    ),
                  },
                  { key: "recuperar", header: "Recuperar", priority: 3, mobileLabel: "Recuperar", render: (r) => <Badge variant={sevVariant(r.severity)}>{fmtBytes(r.drop_size_bytes)}</Badge> },
                  {
                    key: "ddl", header: "DDL", priority: 1, className: "text-right", headClassName: "text-right", mobileLabel: "DDL",
                    render: (r) => (
                      <Button size="sm" variant="outline" aria-label={`Copiar o DROP do índice ${r.drop_index}`} onClick={() => copy(r.drop_ddl)}>
                        <Copy className="h-3 w-3 mr-1" /> DROP
                      </Button>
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
