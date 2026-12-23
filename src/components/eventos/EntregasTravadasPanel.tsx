import { useState } from "react";
import { RefreshCw, Send, SendHorizonal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import { EmptyState } from "@/components/common/EmptyState";
import {
  useAcaoDoBarramento,
  useEntregasDeEventos,
  type EntregaDeEvento,
} from "@/hooks/system/useBarramentoEventos";
import { descreverFalha } from "@/lib/mensagensErro";
import { formatDateTime } from "@/lib/formatters";

const COR_DO_STATUS: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  pendente: "secondary",
  enviando: "default",
  erro: "destructive",
  morto: "destructive",
  entregue: "outline",
};

/**
 * Entregas da outbox que ainda não chegaram ao destino (`outbox_entregas`), com
 * reenvio por evento e reenvio por janela de tempo.
 *
 * As duas ações chamam RPCs `service_role` pela edge `eventos-admin`: do
 * navegador, `eventos_reenfileirar` devolveria `permission denied`.
 */
export function EntregasTravadasPanel() {
  const { data, isLoading, isError, error, isFetching, refetch } =
    useEntregasDeEventos();
  const acao = useAcaoDoBarramento();
  const [destino, setDestino] = useState("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");

  const janelaPronta = destino.trim() !== "" && de !== "" && ate !== "";

  const colunas: ResponsiveColumn<EntregaDeEvento>[] = [
    {
      key: "evento",
      header: "Evento",
      priority: 1,
      render: (e) => (
        <span className="flex flex-col">
          <span className="font-mono text-xs">{e.eventoId.slice(0, 8)}</span>
          <span className="text-xs text-muted-foreground">{e.tipo ?? "—"}</span>
        </span>
      ),
    },
    {
      key: "destino",
      header: "Destino",
      priority: 1,
      render: (e) => <span className="font-medium">{e.destino}</span>,
    },
    {
      key: "status",
      header: "Status",
      priority: 1,
      render: (e) => (
        <Badge variant={COR_DO_STATUS[e.status] ?? "secondary"}>
          {e.status}
        </Badge>
      ),
    },
    {
      key: "tentativas",
      header: "Tentativas",
      priority: 2,
      render: (e) => <span className="tabular-nums">{e.tentativas}</span>,
    },
    {
      key: "proxima",
      header: "Próxima tentativa",
      priority: 3,
      render: (e) => (
        <span className="whitespace-nowrap text-sm">
          {formatDateTime(e.proximaTentativaEm)}
        </span>
      ),
    },
    {
      key: "erro",
      header: "Último erro",
      priority: 3,
      render: (e) => (
        <span className="break-words text-xs text-muted-foreground">
          {e.ultimoErro ?? "—"}
        </span>
      ),
    },
    {
      key: "acao",
      header: "Ação",
      priority: 2,
      render: (e) => (
        <Button
          variant="outline"
          size="sm"
          disabled={acao.isPending}
          onClick={() =>
            acao.mutate({
              acao: "reenfileirar",
              evento_id: e.eventoId,
              destino: e.destino,
            })
          }
        >
          <Send className="mr-2 h-3.5 w-3.5" />
          Reenfileirar
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <SendHorizonal className="h-5 w-5 text-primary" />
            Entregas não concluídas
          </CardTitle>
          <CardDescription>
            Eventos ainda não aceitos pelo destino. Reenfileirar zera a espera e
            devolve o evento ao despachante na próxima rodada do cron.
          </CardDescription>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          aria-label="Recarregar entregas de eventos"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
          />
        </Button>
      </CardHeader>
      <CardContent className="space-y-6 p-0">
        <div className="grid gap-3 px-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="janela-destino">Destino da janela</Label>
            <Input
              id="janela-destino"
              placeholder="promo_gifts"
              value={destino}
              onChange={(ev) => setDestino(ev.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="janela-de">De</Label>
            <Input
              id="janela-de"
              type="datetime-local"
              value={de}
              onChange={(ev) => setDe(ev.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="janela-ate">Até</Label>
            <Input
              id="janela-ate"
              type="datetime-local"
              value={ate}
              onChange={(ev) => setAte(ev.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button
              className="w-full"
              disabled={!janelaPronta || acao.isPending}
              onClick={() =>
                acao.mutate({
                  acao: "reenviar_janela",
                  destino: destino.trim(),
                  de: new Date(de).toISOString(),
                  ate: new Date(ate).toISOString(),
                })
              }
            >
              <Send className="mr-2 h-4 w-4" />
              Reenviar janela
            </Button>
          </div>
        </div>

        {isLoading && (
          <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
        )}
        {isError && (
          <p className="p-6 text-sm text-destructive">
            Não foi possível ler as entregas.{" "}
            {descreverFalha(error, "ler as entregas de eventos")}
          </p>
        )}
        {!isLoading && !isError && (data?.length ?? 0) === 0 && (
          <EmptyState
            variant="inbox"
            title="Nada parado na fila"
            description="Toda entrega publicada foi aceita pelo destino. Eventos com erro ou mortos apareceriam aqui."
            size="sm"
          />
        )}
        {(data?.length ?? 0) > 0 && (
          <ResponsiveTable
            data={data ?? []}
            columns={colunas}
            ariaLabel="Entregas de eventos não concluídas"
            keyExtractor={(e) => `${e.eventoId}:${e.destino}`}
          />
        )}
      </CardContent>
    </Card>
  );
}

export default EntregasTravadasPanel;
