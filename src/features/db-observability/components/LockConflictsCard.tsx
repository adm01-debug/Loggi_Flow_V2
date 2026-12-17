import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Button } from "@/components/ui/button";
import { Lock, Zap } from "lucide-react";
import { toast } from "sonner";
import { useLockConflicts } from "../hooks/useLockConflicts";
import { useCancelQuery } from "../hooks/useLongRunningQueries";
import { severityVariantDefault as sevVariant } from "./_severityHelpers";

export function LockConflictsCard() {
  const { data, isLoading, error } = useLockConflicts(50);
  const cancel = useCancelQuery();

  const kill = async (pid: number) => {
    try {
      const ok = await cancel.mutateAsync({ pid, terminate: true });
      toast[ok ? "success" : "error"](ok ? `PID ${pid} terminado` : `Falha ao terminar PID ${pid}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-primary" />
          Conflitos de lock em tempo real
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
            return <p className="text-sm text-muted-foreground">Nenhum lock em espera detectado.</p>;
          }
          return (
            <div className="overflow-x-auto">
              <ResponsiveTable
                data={data}
                keyExtractor={(c, idx) => `${c.blocked_pid}-${c.blocking_pid}-${idx}`}
                ariaLabel="Conflitos de lock no banco"
                columns={[
                  {
                    key: "bloqueado", header: "Bloqueado", priority: 1, className: "font-mono text-xs",
                    render: (c) => (
                      <>
                        PID {c.blocked_pid}
                        <div className="text-muted-foreground truncate max-w-xs" title={c.blocked_query}>
                          {c.blocked_query}
                        </div>
                      </>
                    ),
                  },
                  {
                    key: "espera", header: "Espera", priority: 1,
                    render: (c) => (
                      <Badge variant={sevVariant(c.severity)}>{Math.round(c.blocked_duration_seconds)}s</Badge>
                    ),
                  },
                  {
                    key: "bloqueador", header: "Bloqueador", priority: 2, mobileLabel: "Bloqueador", className: "font-mono text-xs",
                    render: (c) => (
                      <>
                        PID {c.blocking_pid} · {c.blocking_state}
                        <div className="text-muted-foreground truncate max-w-xs" title={c.blocking_query}>
                          {c.blocking_query}
                        </div>
                      </>
                    ),
                  },
                  {
                    key: "lock", header: "Lock", priority: 3, mobileLabel: "Lock", className: "text-xs",
                    render: (c) => (
                      <>
                        <Badge variant="outline">{c.lock_mode}</Badge>
                        <div className="text-muted-foreground mt-1">{c.lock_type}</div>
                      </>
                    ),
                  },
                  {
                    key: "relacao", header: "Relação", priority: 2, mobileLabel: "Relação", className: "font-mono text-xs",
                    render: (c) => <>{c.relation || "—"}</>,
                  },
                  {
                    key: "acao", header: "Ação", priority: 1, headClassName: "text-right", className: "text-right whitespace-nowrap",
                    render: (c) => (
                      <Button
                        size="sm"
                        variant="destructive"
                        aria-label={`Encerrar processo ${c.blocking_pid} que bloqueia ${c.blocked_pid}`}
                        disabled={cancel.isPending}
                        onClick={() => kill(c.blocking_pid)}
                      >
                        <Zap className="h-3 w-3 mr-1" /> Kill blocker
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
