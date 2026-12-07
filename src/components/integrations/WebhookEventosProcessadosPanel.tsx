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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useWebhookEventsProcessed } from "@/hooks/integrations/useWebhookEventsProcessed";
import { formatDateTime } from "@/lib/formatters";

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
          <p className="p-6 text-sm text-destructive">
            Não foi possível ler os eventos:{" "}
            {error instanceof Error ? error.message : "erro"}
          </p>
        )}
        {data && data.eventos.length === 0 && (
          <p className="p-6 text-sm text-muted-foreground">
            Nenhum evento processado ainda. Aparecem aqui quando uma
            transportadora envia um webhook aceito.
          </p>
        )}
        {data && data.eventos.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quando</TableHead>
                <TableHead>Provedor</TableHead>
                <TableHead>Id do evento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.eventos.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="whitespace-nowrap text-sm">
                    {formatDateTime(e.processadoEm)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{e.provedor}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {e.eventId}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default WebhookEventosProcessadosPanel;
