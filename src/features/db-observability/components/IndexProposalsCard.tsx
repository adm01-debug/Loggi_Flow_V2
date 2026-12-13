import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CheckCircle2, XCircle, Database, Play, Activity, TrendingUp, TrendingDown } from "lucide-react";
import {
  useIndexProposals,
  useApplyIndexProposal,
  useRejectIndexProposal,
  useMeasureIndexImpact,
} from "../hooks/useIndexProposals";

const statusColor: Record<string, string> = {
  proposed: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  approved: "bg-sky-500/15 text-sky-600 border-sky-500/30",
  applied: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  rejected: "bg-muted text-muted-foreground",
  failed: "bg-destructive/15 text-destructive border-destructive/30",
  reverted: "bg-orange-500/15 text-orange-600 border-orange-500/30",
};

const statusLabel: Record<string, string> = {
  proposed: "Proposto",
  approved: "Aprovado",
  applied: "Aplicado",
  rejected: "Rejeitado",
  failed: "Falhou",
  reverted: "Revertido",
};

function ImpactCell({
  baseline,
  current,
  pct,
}: {
  baseline: number | null;
  current: number | null;
  pct: number | null;
}) {
  if (baseline == null && current == null) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }
  const positive = (pct ?? 0) > 0;
  const Icon = positive ? TrendingDown : TrendingUp;
  const color = positive ? "text-emerald-600" : "text-destructive";
  return (
    <div className="text-xs space-y-0.5">
      <div className="text-muted-foreground">
        {baseline != null ? `${baseline.toFixed(1)}ms` : "—"}
        {" → "}
        {current != null ? `${current.toFixed(1)}ms` : "—"}
      </div>
      {pct != null && (
        <div className={`flex items-center gap-1 font-medium ${color}`}>
          <Icon className="h-3 w-3" />
          {pct > 0 ? `-${pct}%` : `+${Math.abs(pct)}%`}
        </div>
      )}
    </div>
  );
}

export function IndexProposalsCard() {
  const { data, isLoading, error } = useIndexProposals();
  const apply = useApplyIndexProposal();
  const reject = useRejectIndexProposal();
  const measure = useMeasureIndexImpact();

  return (
    <Card className="card-raised">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Database className="h-5 w-5 text-primary" />
          Propostas de Índice
        </CardTitle>
        <CardDescription>
          Sugestões com aprovação humana e medição de impacto (baseline vs. pós-aplicação).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className="h-40 w-full" />}
        {error && <p className="text-sm text-destructive">Erro ao carregar propostas.</p>}
        {!isLoading && data && data.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Nenhuma proposta ainda. Abra os detalhes de uma query no Top Queries para gerar uma.
          </p>
        )}
        {data && data.length > 0 && (
          <ResponsiveTable
            data={data}
            keyExtractor={(p) => String(p.id)}
            ariaLabel="Propostas de índice"
            columns={[
              {
                key: "ddl", header: "DDL", priority: 1, className: "max-w-md",
                render: (p) => (
                  <>
                    <code className="text-xs font-mono block truncate">{p.ddl}</code>
                    {p.error_message && (
                      <p className="text-xs text-destructive mt-1">{p.error_message}</p>
                    )}
                    {p.revert_reason && (
                      <p className="text-xs text-orange-600 mt-1">↩ {p.revert_reason}</p>
                    )}
                  </>
                ),
              },
              { key: "tabela", header: "Tabela", priority: 2, mobileLabel: "Tabela", className: "text-xs", render: (p) => p.target_table ?? "—" },
              {
                key: "status", header: "Status", priority: 1,
                render: (p) => (
                  <Badge variant="outline" className={statusColor[p.status]}>
                    {statusLabel[p.status]}
                  </Badge>
                ),
              },
              {
                key: "impacto", header: "Impacto", priority: 2, mobileLabel: "Impacto",
                render: (p) => (
                  <ImpactCell
                    baseline={p.baseline_mean_ms}
                    current={p.post_apply_mean_ms}
                    pct={p.improvement_pct}
                  />
                ),
              },
              {
                key: "acoes", header: "Ações", priority: 1, className: "text-right", headClassName: "text-right", mobileLabel: "Ações",
                render: (p) => (
                  <>
                    {(p.status === "proposed" || p.status === "approved") && (
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => apply.mutate(p.id)}
                          disabled={apply.isPending}
                        >
                          <Play className="h-3 w-3 mr-1" />
                          Aplicar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Rejeitar proposta de índice"
                          onClick={() => reject.mutate({ id: p.id })}
                          disabled={reject.isPending}
                        >
                          <XCircle className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                    {p.status === "applied" && (
                      <div className="flex justify-end items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        {p.queryid != null && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => measure.mutate(p.id)}
                            disabled={measure.isPending}
                          >
                            <Activity className="h-3 w-3 mr-1" />
                            Medir
                          </Button>
                        )}
                      </div>
                    )}
                  </>
                ),
              },
            ]}
          />
        )}
      </CardContent>
    </Card>
  );
}
