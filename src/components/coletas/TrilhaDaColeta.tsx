import { CalendarClock, History, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import {
  useColetaEventos,
  rotuloDoEvento,
  type EventoDaColeta,
} from "@/hooks/logistics/useColetaEventos";
import { descreverFalha } from "@/lib/mensagensErro";
import { formatDateTime } from "@/lib/formatters";

function Janela({ evento }: { evento: EventoDaColeta }) {
  if (!evento.janelaInicio && !evento.janelaFim) return null;
  return (
    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <CalendarClock className="h-3.5 w-3.5" />
      Nova janela:{" "}
      {evento.janelaInicio ? formatDateTime(evento.janelaInicio) : "—"}
      {" → "}
      {evento.janelaFim ? formatDateTime(evento.janelaFim) : "—"}
    </p>
  );
}

/**
 * Reagendamento, cancelamento e ocorrência da coleta, lidos de
 * `coletas_eventos` — a tabela que guarda motivo e nova janela em coluna
 * própria, e que nenhuma tela lia antes de 2026-12-17.
 */
export function TrilhaDaColeta({ coletaId }: { coletaId: string | null }) {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useColetaEventos(coletaId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted-foreground">
          <History className="h-4 w-4" />
          Reagendamentos e ocorrências
        </h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Recarregar trilha da coleta"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
        </Button>
      </div>

      {isLoading && (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      )}

      {isError && (
        <p className="text-sm text-destructive">
          Não foi possível ler a trilha.{" "}
          {descreverFalha(error, "ler a trilha da coleta")}
        </p>
      )}

      {!isLoading && !isError && (data?.length ?? 0) === 0 && (
        <EmptyState
          icon={History}
          title="Sem reagendamento nem ocorrência"
          description="Esta coleta não foi reagendada, cancelada e não registrou ocorrência."
          size="sm"
        />
      )}

      {(data?.length ?? 0) > 0 && (
        <ol className="space-y-3">
          {(data ?? []).map((evento) => (
            <li
              key={evento.id}
              className="rounded-xl border border-white/5 bg-sidebar-accent/30 p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{rotuloDoEvento(evento.tipo)}</Badge>
                {evento.statusAnterior && evento.statusNovo && (
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {evento.statusAnterior} → {evento.statusNovo}
                  </span>
                )}
                <span className="ml-auto whitespace-nowrap text-xs text-muted-foreground">
                  {formatDateTime(evento.ocorridoEm)}
                </span>
              </div>
              {evento.motivo && (
                <p className="mt-2 text-sm text-foreground/90">
                  {evento.motivo}
                </p>
              )}
              <Janela evento={evento} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default TrilhaDaColeta;
