import { CheckCircle2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import { useWebhookEventsProcessed, type EventoProcessado } from "@/hooks/integrations/useWebhookEventsProcessed";
import { formatDateTime } from "@/lib/formatters";

const COLUNAS: ResponsiveColumn<EventoProcessado>[] = [
  {
    key: "quando",
    header: "Quando",
    priority: 1,
    render: (e) => <span className="whitespace-nowrap text-sm">{formatDateTime(e.processadoEm)}</span>,
  },
  {
    key: "provedor",
    header: "Provedor",
    priority: 1,
    render: (e) => <Badge variant="secondary">{e.provedor}</Badge>,
  },
  {
    key: "evento",
    header: "Id do evento",
    priority: 2,
    render: (e) => <span className="font-mono text-xs">{e.eventId}</span>,
  },
];

/** Eventos de webhook já tratados (chave de idempotência): o que impede o reenvio de mudar o pedido duas vezes. */
export function WebhookEventosProcessadosPanel() {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useWebhookEventsProcessed();

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CheckCircle2 className="h-5 w-5 text-primary" />
            Eventos de webhook processados
          </CardTitle>
          <CardDescription>
            Cada evento aceito de Lalamove e Rodonaves fica registrado aqui; um
            reenvio com o mesmo id é ignorado.
            {data && ` ${data.total} registrados no total.`}
          </CardDescription>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Recarregar eventos processados"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
        </Button>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        {isLoading && (
          <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
        )}
        {isError && (
          <div className="p-6 space-y-3">
            <p className="text-sm text-destructive">
              Não foi possível ler os eventos:{" "}
              {error instanceof Error ? error.message : "erro"}
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Tentar de novo
            </Button>
          </div>
        )}
        {data && data.eventos.length === 0 && (
          <p className="p-6 text-sm text-muted-foreground">
            Nenhum evento processado ainda. Aparecem aqui quando uma
            transportadora envia um webhook aceito.
          </p>
        )}
        {data && data.eventos.length > 0 && (
          <ResponsiveTable
            data={data.eventos}
            columns={COLUNAS}
            ariaLabel="Eventos de webhook processados"
            keyExtractor={(e) => e.id}
          />
        )}
      </CardContent>
    </Card>
  );
}

export default WebhookEventosProcessadosPanel;
