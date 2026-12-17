import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ScrollText, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccuracyMetaAudit, type AccuracyMetaAuditRow } from "@/hooks/logistics/useAccuracyMetaAudit";

type StatusFilter = "all" | "read" | "unread";

const COLUNAS: ResponsiveColumn<AccuracyMetaAuditRow>[] = [
  {
    key: "data",
    header: "Data",
    priority: 2,
    render: (r) => (
      <span className="tabular-nums text-xs">
        {format(new Date(r.created_at), "dd/MM/yy HH:mm", { locale: ptBR })}
      </span>
    ),
  },
  {
    key: "transportadora",
    header: "Transportadora",
    priority: 1,
    render: (r) => <span className="font-semibold uppercase text-xs">{r.carrier ?? "Todas"}</span>,
  },
  {
    key: "motivo",
    header: "Motivo",
    priority: 1,
    render: (r) => (
      <span className="text-xs text-muted-foreground max-w-md truncate">{r.message}</span>
    ),
  },
  {
    key: "meta",
    header: "Meta",
    priority: 2,
    render: (r) => (
      <span className="text-right tabular-nums block">
        {r.target_pct != null ? `${r.target_pct}%` : "—"}
      </span>
    ),
  },
  {
    key: "acuracia",
    header: "Acurácia",
    priority: 2,
    render: (r) => (
      <span className="text-right tabular-nums block">
        {r.actual_pct != null ? `${r.actual_pct.toFixed(1)}%` : "—"}
      </span>
    ),
  },
  {
    key: "dias",
    header: "Dias",
    priority: 2,
    render: (r) => <span className="text-right tabular-nums block">{r.breach_days ?? "—"}</span>,
  },
  {
    key: "status",
    header: "Status",
    priority: 1,
    render: (r) =>
      r.read ? (
        <Badge variant="default" className="gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Lido
          {r.read_at && (
            <span className="ml-1 opacity-70">{format(new Date(r.read_at), "dd/MM HH:mm")}</span>
          )}
        </Badge>
      ) : (
        <Badge variant="destructive" className="gap-1">
          <AlertTriangle className="w-3 h-3" /> Pendente
        </Badge>
      ),
  },
];

export function AccuracyMetaAuditPanel() {
  const { data, isLoading, refetch, isFetching } = useAccuracyMetaAudit(200);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data ?? []).filter((r) => {
      if (status === "read" && !r.read) return false;
      if (status === "unread" && r.read) return false;
      if (!term) return true;
      return (
        r.title.toLowerCase().includes(term) ||
        r.message.toLowerCase().includes(term) ||
        (r.carrier ?? "").toLowerCase().includes(term)
      );
    });
  }, [data, search, status]);

  const total = data?.length ?? 0;
  const unread = (data ?? []).filter((r) => !r.read).length;

  return (
    <div className="card-base p-6 space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-primary/10 text-primary">
            <ScrollText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-lg tracking-tight">
              Auditoria de Alertas de Meta
            </h3>
            <p className="text-xs text-muted-foreground">
              Histórico de notificações geradas pelo monitor diário de acurácia
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1">
            <Clock className="w-3 h-3" /> {total} eventos
          </Badge>
          <Badge variant={unread > 0 ? "destructive" : "default"} className="gap-1">
            <AlertTriangle className="w-3 h-3" /> {unread} pendentes
          </Badge>
        </div>
      </div>

      <div className="flex flex-col gap-2 md:flex-row">
        <Input
          placeholder="Buscar por transportadora, título ou mensagem..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="md:max-w-sm"
        />
        <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
          <SelectTrigger className="md:w-48">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="unread">Não lidos</SelectItem>
            <SelectItem value="read">Lidos</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
          className="md:ml-auto"
        >
          Atualizar
        </Button>
      </div>

      <ResponsiveTable
        data={rows}
        columns={COLUNAS}
        ariaLabel="Histórico de alertas de meta de acurácia"
        keyExtractor={(r) => r.id}
        carregando={isLoading}
        emptyState={
          <p className="rounded-xl border py-8 text-center text-sm text-muted-foreground">
            Nenhum alerta registrado no período.
          </p>
        }
      />
    </div>
  );
}
