import { AlertTriangle, Download, RefreshCw, RotateCw } from "lucide-react";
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
  ResponsiveTable,
  type ResponsiveColumn,
} from "@/components/common/ResponsiveTable";
import { EmptyState } from "@/components/common/EmptyState";
import {
  useAcaoDoBarramento,
  useEntradasPendentes,
  useFalhasDePublicacao,
  type EntradaPendente,
  type FalhaDePublicacao,
} from "@/hooks/system/useBarramentoEventos";
import { descreverFalha } from "@/lib/mensagensErro";
import { formatDateTime } from "@/lib/formatters";

const COLUNAS_FALHA: ResponsiveColumn<FalhaDePublicacao>[] = [
  {
    key: "quando",
    header: "Quando",
    priority: 1,
    render: (f) => (
      <span className="whitespace-nowrap text-sm">
        {formatDateTime(f.criadoEm)}
      </span>
    ),
  },
  {
    key: "tipo",
    header: "Tipo",
    priority: 1,
    render: (f) => <span className="font-mono text-xs">{f.tipo}</span>,
  },
  {
    key: "motivo",
    header: "Motivo",
    priority: 1,
    render: (f) => <Badge variant="destructive">{f.motivo}</Badge>,
  },
  {
    key: "chave",
    header: "Chave de negócio",
    priority: 2,
    render: (f) => (
      <span className="break-all font-mono text-xs">
        {f.chaveNegocio ?? "—"}
      </span>
    ),
  },
  {
    key: "origem",
    header: "Origem",
    priority: 3,
    render: (f) => <span className="text-xs">{f.origem ?? "—"}</span>,
  },
];

/**
 * Entrada do barramento: o que chegou (`evento_inbox`) e ainda não virou efeito
 * no domínio, e o que não conseguiu ser publicado (`evento_publicacao_falha`).
 *
 * `motivo = 'sem_destino'` é o caso mais comum: o evento foi gerado mas nenhum
 * destino de `evento_destinos` assina aquele tipo.
 */
export function EntradaDeEventosPanel() {
  const entradas = useEntradasPendentes();
  const falhas = useFalhasDePublicacao();
  const acao = useAcaoDoBarramento();

  const colunasEntrada: ResponsiveColumn<EntradaPendente>[] = [
    {
      key: "evento",
      header: "Evento",
      priority: 1,
      render: (e) => (
        <span className="font-mono text-xs">{e.eventoId.slice(0, 8)}</span>
      ),
    },
    {
      key: "tipo",
      header: "Tipo",
      priority: 1,
      render: (e) => <span className="font-mono text-xs">{e.tipo}</span>,
    },
    {
      key: "origem",
      header: "Origem",
      priority: 2,
      render: (e) => <span className="text-xs">{e.origem ?? "—"}</span>,
    },
    {
      key: "recebido",
      header: "Recebido",
      priority: 2,
      render: (e) => (
        <span className="whitespace-nowrap text-sm">
          {formatDateTime(e.recebidoEm)}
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
            acao.mutate({ acao: "reprocessar_entrada", evento_id: e.eventoId })
          }
        >
          <RotateCw className="mr-2 h-3.5 w-3.5" />
          Reprocessar
        </Button>
      ),
    },
  ];

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Download className="h-5 w-5 text-primary" />
              Entrada pendente
            </CardTitle>
            <CardDescription>
              Eventos recebidos de outro sistema que ainda não viraram efeito
              aqui (sem <code className="font-mono text-xs">processado_em</code>
              ).
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => entradas.refetch()}
            disabled={entradas.isFetching}
            aria-label="Recarregar entrada de eventos"
          >
            <RefreshCw
              className={`h-4 w-4 ${entradas.isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {entradas.isLoading && (
            <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
          )}
          {entradas.isError && (
            <p className="p-6 text-sm text-destructive">
              Não foi possível ler a entrada.{" "}
              {descreverFalha(entradas.error, "ler a entrada de eventos")}
            </p>
          )}
          {!entradas.isLoading &&
            !entradas.isError &&
            (entradas.data?.length ?? 0) === 0 && (
              <EmptyState
                variant="inbox"
                title="Entrada vazia"
                description="Todo evento recebido já foi processado."
                size="sm"
              />
            )}
          {(entradas.data?.length ?? 0) > 0 && (
            <ResponsiveTable
              data={entradas.data ?? []}
              columns={colunasEntrada}
              ariaLabel="Eventos de entrada pendentes"
              keyExtractor={(e) => e.eventoId}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Falhas de publicação
            </CardTitle>
            <CardDescription>
              Eventos que não entraram na fila.{" "}
              <code className="font-mono text-xs">sem_destino</code> quer dizer
              que nenhum destino assina aquele tipo.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => falhas.refetch()}
            disabled={falhas.isFetching}
            aria-label="Recarregar falhas de publicação"
          >
            <RefreshCw
              className={`h-4 w-4 ${falhas.isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {falhas.isLoading && (
            <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
          )}
          {falhas.isError && (
            <p className="p-6 text-sm text-destructive">
              Não foi possível ler as falhas.{" "}
              {descreverFalha(falhas.error, "ler as falhas de publicação")}
            </p>
          )}
          {!falhas.isLoading &&
            !falhas.isError &&
            (falhas.data?.length ?? 0) === 0 && (
              <EmptyState
                variant="inbox"
                title="Nenhuma falha registrada"
                description="Todo evento gerado encontrou pelo menos um destino."
                size="sm"
              />
            )}
          {(falhas.data?.length ?? 0) > 0 && (
            <ResponsiveTable
              data={falhas.data ?? []}
              columns={COLUNAS_FALHA}
              ariaLabel="Falhas de publicação de eventos"
              keyExtractor={(f) => String(f.id)}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default EntradaDeEventosPanel;
