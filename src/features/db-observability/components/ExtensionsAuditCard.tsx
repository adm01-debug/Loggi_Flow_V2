import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Puzzle, Copy } from "lucide-react";
import { toast } from "sonner";
import { useExtensionsAudit } from "../hooks/useExtensionsAudit";

export function ExtensionsAuditCard() {
  const { data, isLoading, error } = useExtensionsAudit();
  const outdated = data?.filter((e) => e.update_available).length ?? 0;

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Comando copiado");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Puzzle className="h-5 w-5 text-primary" />
            Extensões PostgreSQL
          </CardTitle>
          <div className="flex gap-2">
            {outdated > 0 ? (
              <Badge>{outdated} atualização(ões)</Badge>
            ) : (
              <Badge variant="secondary">Tudo atualizado</Badge>
            )}
            <Badge variant="outline">{data?.length ?? 0} instaladas</Badge>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Extensões instaladas, versão atual vs. disponível.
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
            return <p className="text-sm text-muted-foreground">Sem extensões.</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(row) => row.extension_name}
                ariaLabel="Auditoria de extensões do banco"
                columns={[
                  { key: "ext", header: "Extensão", priority: 1, className: "font-mono text-xs font-medium", render: (row) => <>{row.extension_name}</> },
                  { key: "schema", header: "Schema", priority: 2, mobileLabel: "Schema", className: "text-xs text-muted-foreground", render: (row) => <>{row.schema_name}</> },
                  { key: "instalada", header: "Instalada", priority: 2, mobileLabel: "Instalada", className: "tabular-nums", render: (row) => <>{row.installed_version}</> },
                  { key: "disponivel", header: "Disponível", priority: 3, mobileLabel: "Disponível", className: "tabular-nums", render: (row) => <>{row.default_version ?? "-"}</> },
                  {
                    key: "status", header: "Status", priority: 1,
                    render: (row) =>
                      row.update_available ? <Badge>update</Badge> : <Badge variant="secondary">ok</Badge>,
                  },
                  {
                    key: "acao", header: "Ação", priority: 1,
                    render: (row) =>
                      row.update_available ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 gap-1"
                          aria-label={`Copiar comando de atualização de ${row.extension_name}`}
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
