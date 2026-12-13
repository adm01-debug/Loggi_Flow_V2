import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Activity, Ban, Zap } from "lucide-react";
import { toast } from "sonner";
import { useCancelQuery, useLongRunningQueries } from "../hooks/useLongRunningQueries";

const severityVariant = (s: string): "destructive" | "default" | "secondary" => {
  if (s === "critical") return "destructive";
  if (s === "warning") return "default";
  return "secondary";
};


export function LongRunningQueriesCard() {
  const { data, isLoading, error } = useLongRunningQueries(30, 50);
  const cancelMutation = useCancelQuery();

  const handleCancel = async (pid: number, terminate: boolean) => {
    const action = terminate ? "terminar" : "cancelar";
    const actionPast = terminate ? "terminada" : "cancelada";
    try {
      const ok = await cancelMutation.mutateAsync({ pid, terminate });
      if (ok) {
        toast.success(`Query ${actionPast} (PID ${pid})`);
      } else {
        toast.error(`Falha ao ${action} PID ${pid}`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao cancelar query");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          Queries longas em execução
          {data && data.length > 0 && (
            <Badge variant="destructive" className="ml-auto">{data.length}</Badge>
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
            return <p className="text-sm text-muted-foreground">Nenhuma query longa em execução (≥ 30s).</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(q) => String(q.pid)}
                ariaLabel="Consultas em execução"
                columns={[
                  { key: "pid", header: "PID", priority: 1, className: "font-mono", render: (q) => <>{q.pid}</> },
                  { key: "usuario", header: "Usuário", priority: 3, mobileLabel: "Usuário", className: "text-sm", render: (q) => <>{q.usename ?? "—"}</> },
                  {
                    key: "duracao", header: "Duração", priority: 1,
                    render: (q) => (
                      <Badge variant={severityVariant(q.severity)}>{Math.round(q.duration_seconds)}s</Badge>
                    ),
                  },
                  {
                    key: "estado", header: "Estado", priority: 2, mobileLabel: "Estado", className: "text-xs text-muted-foreground",
                    render: (q) => (
                      <>
                        {q.state}
                        {q.wait_event ? ` · ${q.wait_event}` : ""}
                      </>
                    ),
                  },
                  {
                    key: "query", header: "Query", priority: 1, className: "max-w-md truncate font-mono text-xs",
                    render: (q) => <span title={q.query}>{q.query}</span>,
                  },
                  {
                    key: "acoes", header: "Ações", priority: 1, headClassName: "text-right", className: "text-right space-x-2 whitespace-nowrap",
                    render: (q) => (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Cancelar consulta ${q.pid}`}
                          disabled={cancelMutation.isPending}
                          onClick={() => handleCancel(q.pid, false)}
                        >
                          <Ban className="h-3 w-3 mr-1" /> Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          aria-label={`Encerrar consulta ${q.pid}`}
                          disabled={cancelMutation.isPending}
                          onClick={() => handleCancel(q.pid, true)}
                        >
                          <Zap className="h-3 w-3 mr-1" /> Kill
                        </Button>
                      </>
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
