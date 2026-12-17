import { Activity, Inbox, RefreshCw } from "lucide-react";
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
  useDestinosDeEventos,
  useFilaDeEventos,
  type DestinoCadastrado,
  type FilaDeDestino,
} from "@/hooks/system/useBarramentoEventos";
import { descreverFalha } from "@/lib/mensagensErro";

const COLUNAS_FILA: ResponsiveColumn<FilaDeDestino>[] = [
  {
    key: "destino",
    header: "Destino",
    priority: 1,
    render: (f) => (
      <span className="flex items-center gap-2 font-medium">
        {f.destino}
        {!f.ativo && <Badge variant="outline">desligado</Badge>}
      </span>
    ),
  },
  {
    key: "pendentes",
    header: "Pendentes",
    priority: 1,
    render: (f) => <span className="tabular-nums">{f.pendentes}</span>,
  },
  {
    key: "comErro",
    header: "Com erro",
    priority: 1,
    render: (f) => (
      <span
        className={
          f.comErro > 0 ? "font-semibold text-destructive" : "tabular-nums"
        }
      >
        {f.comErro}
      </span>
    ),
  },
  {
    key: "mortos",
    header: "Mortos",
    priority: 2,
    render: (f) => (
      <span
        className={
          f.mortos > 0 ? "font-semibold text-destructive" : "tabular-nums"
        }
      >
        {f.mortos}
      </span>
    ),
  },
  {
    key: "idade",
    header: "Mais antigo (min)",
    priority: 2,
    render: (f) => <span className="tabular-nums">{f.idadeMinutos}</span>,
  },
];

const COLUNAS_DESTINO: ResponsiveColumn<DestinoCadastrado>[] = [
  {
    key: "nome",
    header: "Destino",
    priority: 1,
    render: (d) => <span className="font-medium">{d.nome}</span>,
  },
  {
    key: "url",
    header: "Endpoint",
    priority: 2,
    render: (d) => <span className="break-all font-mono text-xs">{d.url}</span>,
  },
  {
    key: "tipos",
    header: "Tipos assinados",
    priority: 2,
    render: (d) => (
      <span className="flex flex-wrap gap-1">
        {d.tipos.length === 0 ? (
          <span className="text-xs text-muted-foreground">todos</span>
        ) : (
          d.tipos.map((t) => (
            <Badge
              key={t}
              variant="secondary"
              className="font-mono text-[10px]"
            >
              {t}
            </Badge>
          ))
        )}
      </span>
    ),
  },
  {
    key: "tentativas",
    header: "Máx. tentativas",
    priority: 3,
    render: (d) => <span className="tabular-nums">{d.maxTentativas}</span>,
  },
  {
    key: "ativo",
    header: "Estado",
    priority: 1,
    render: (d) => (
      <Badge variant={d.ativo ? "default" : "outline"}>
        {d.ativo ? "ativo" : "desligado"}
      </Badge>
    ),
  },
];

/**
 * Saúde da fila por destino (view `evento_fila_saude`) e o cadastro de destinos
 * (`evento_destinos`), mais o botão que varre a entrada ainda não processada.
 */
export function FilaDeEventosPanel() {
  const fila = useFilaDeEventos();
  const destinos = useDestinosDeEventos();
  const acao = useAcaoDoBarramento();

  const carregando = fila.isLoading || destinos.isLoading;
  const recarregando = fila.isFetching || destinos.isFetching;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="h-5 w-5 text-primary" />
            Fila de entrega por destino
          </CardTitle>
          <CardDescription>
            Cada evento publicado vira uma entrega por destino assinante.
            Pendente e com erro são retentados pelo despachante; morto parou de
            retentar e precisa de reenvio manual.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              acao.mutate({ acao: "reprocessar_inbox", limite: 100 })
            }
            disabled={acao.isPending}
          >
            <Inbox className="mr-2 h-4 w-4" />
            Reprocessar entrada
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              fila.refetch();
              destinos.refetch();
            }}
            disabled={recarregando}
            aria-label="Recarregar fila de eventos"
          >
            <RefreshCw
              className={`h-4 w-4 ${recarregando ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 p-0">
        {carregando && (
          <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
        )}
        {fila.isError && (
          <p className="p-6 text-sm text-destructive">
            Não foi possível ler a fila.{" "}
            {descreverFalha(fila.error, "ler a fila de eventos")}
          </p>
        )}
        {!carregando && !fila.isError && (fila.data?.length ?? 0) === 0 && (
          <EmptyState
            icon={Activity}
            title="Nenhum destino cadastrado"
            description="A fila nasce quando existe pelo menos um destino em evento_destinos assinando um tipo de evento."
            size="sm"
          />
        )}
        {(fila.data?.length ?? 0) > 0 && (
          <ResponsiveTable
            data={fila.data ?? []}
            columns={COLUNAS_FILA}
            ariaLabel="Saúde da fila de eventos por destino"
            keyExtractor={(f) => f.destino}
          />
        )}
        {(destinos.data?.length ?? 0) > 0 && (
          <div className="space-y-2 border-t pt-4">
            <p className="px-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Destinos cadastrados
            </p>
            <ResponsiveTable
              data={destinos.data ?? []}
              columns={COLUNAS_DESTINO}
              ariaLabel="Destinos de eventos cadastrados"
              keyExtractor={(d) => d.nome}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default FilaDeEventosPanel;
