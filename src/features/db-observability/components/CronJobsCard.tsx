import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import { AlertTriangle, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useCronJobs } from "../hooks/useCronJobs";
import { avaliarCronJobs, type SituacaoCron } from "../cron-status";

const ROTULO: Record<SituacaoCron, string> = {
  falha: "falha",
  atrasado: "atrasado",
  sem_historico: "sem histórico",
  parado: "parado",
  ok: "ok",
};

const VARIANTE: Record<SituacaoCron, "default" | "destructive" | "secondary" | "outline"> = {
  falha: "destructive",
  atrasado: "default",
  sem_historico: "secondary",
  parado: "outline",
  ok: "outline",
};

export function CronJobsCard() {
  const { data, isLoading, error } = useCronJobs();
  const { itens, resumo } = useMemo(() => avaliarCronJobs(data ?? []), [data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-primary" />
          Cron Jobs
        </CardTitle>
        <CardDescription>
          Jobs pg_cron ativos, última execução e o que precisa de atenção.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando…</p>}
        {error && <p className="text-sm text-destructive">Erro ao carregar jobs.</p>}
        {data && data.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            {resumo.em_alerta === 0 ? (
              <span className="text-muted-foreground">
                Nenhum job com falha ou atraso na última execução.
              </span>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <span className="text-muted-foreground">
                  {resumo.em_alerta} de {resumo.total} jobs precisam de atenção:
                </span>
                {resumo.falha > 0 && (
                  <Badge variant="destructive">{resumo.falha} com falha</Badge>
                )}
                {resumo.atrasado > 0 && (
                  <Badge variant="default">{resumo.atrasado} atrasado(s)</Badge>
                )}
                {resumo.sem_historico > 0 && (
                  <Badge variant="secondary">{resumo.sem_historico} sem histórico</Badge>
                )}
              </>
            )}
          </div>
        )}
        {data && data.length > 0 && (
          <ResponsiveTable
            data={itens}
            keyExtractor={(item) => String(item.job.jobid)}
            ariaLabel="Cron jobs do banco"
            rowClassName={(item) => (item.situacao === "falha" ? "bg-destructive/5" : "")}
            columns={[
              { key: "job", header: "Job", priority: 1, className: "font-mono text-xs", render: (item) => <>{item.job.jobname}</> },
              { key: "schedule", header: "Schedule", priority: 3, mobileLabel: "Schedule", className: "font-mono text-xs", render: (item) => <>{item.job.schedule}</> },
              {
                key: "ativo", header: "Ativo", priority: 2, mobileLabel: "Ativo",
                render: (item) => <Badge variant={item.job.active ? "default" : "outline"}>{item.job.active ? "sim" : "não"}</Badge>,
              },
              {
                key: "ultima", header: "Última execução", priority: 2, mobileLabel: "Última execução", className: "text-xs",
                render: (item) => (
                  <>
                    {item.job.last_start
                      ? formatDistanceToNow(new Date(item.job.last_start), { addSuffix: true, locale: ptBR })
                      : "—"}
                  </>
                ),
              },
              {
                key: "status", header: "Status", priority: 2, mobileLabel: "Status",
                render: (item) => {
                  if (!item.job.last_status) return <>—</>;
                  let statusVariant: "default" | "destructive" | "secondary" = "secondary";
                  if (item.job.last_status === "succeeded") statusVariant = "default";
                  else if (item.job.last_status === "failed") statusVariant = "destructive";
                  return <Badge variant={statusVariant}>{item.job.last_status}</Badge>;
                },
              },
              {
                key: "situacao", header: "Situação", priority: 1,
                render: (item) => <Badge variant={VARIANTE[item.situacao]}>{ROTULO[item.situacao]}</Badge>,
              },
              {
                key: "duracao", header: "Duração", priority: 3, mobileLabel: "Duração", className: "text-right tabular-nums text-xs",
                render: (item) => (
                  <>
                    {item.job.last_duration_ms != null ? `${Number(item.job.last_duration_ms).toFixed(0)} ms` : "—"}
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
