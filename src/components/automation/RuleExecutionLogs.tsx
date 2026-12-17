import { useState } from "react";
import { AlertTriangle, CheckCircle2, History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveTable, type ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useRuleExecutionLogs,
  type ExecucaoRegra,
  type FiltroResultado,
} from "@/hooks/logistics/useRuleExecutionLogs";
import { formatDateTime } from "@/lib/formatters";

/**
 * Histórico de execução do motor de regras (ficha 06-01, item 4).
 *
 * O motor grava acerto e erro de cada ação em `rule_execution_logs` desde sempre e
 * nenhuma tela lia a tabela. A visão abre em **"Somente falhas"** porque é o que muda
 * decisão: regra que não dispara (e-mail sem destinatário, ação sem implementação)
 * não aparece em lugar nenhum da operação.
 */

const RESULTADO_LABEL: Record<
  ExecucaoRegra["resultado"],
  { texto: string; variante: "default" | "destructive" | "secondary" }
> = {
  sucesso: { texto: "OK", variante: "secondary" },
  parcial: { texto: "Parcial", variante: "destructive" },
  falha: { texto: "Falhou", variante: "destructive" },
};

const COLUNAS: ResponsiveColumn<ExecucaoRegra>[] = [
  {
    key: "quando",
    header: "Quando",
    priority: 2,
    render: (execucao) => (
      <span className="whitespace-nowrap text-sm">{formatDateTime(execucao.criadoEm)}</span>
    ),
  },
  {
    key: "regra",
    header: "Regra",
    priority: 1,
    render: (execucao) => (
      <span className="text-sm font-medium">
        {execucao.regraNome ?? <span className="text-muted-foreground italic">regra removida</span>}
      </span>
    ),
  },
  {
    key: "entidade",
    header: "Entidade",
    priority: 1,
    render: (execucao) => (
      <span className="text-sm">
        {execucao.entityType}
        <span className="block text-xs text-muted-foreground">{execucao.entityId}</span>
      </span>
    ),
  },
  {
    key: "gatilho",
    header: "Gatilho",
    priority: 3,
    render: (execucao) => <span className="text-sm text-muted-foreground">{execucao.triggerEvent}</span>,
  },
  {
    key: "resultado",
    header: "Resultado",
    priority: 1,
    render: (execucao) => {
      const rotulo = RESULTADO_LABEL[execucao.resultado];
      return <Badge variant={rotulo.variante}>{rotulo.texto}</Badge>;
    },
  },
  {
    key: "acoes",
    header: "Ações / erro",
    priority: 2,
    render: (execucao) => {
      const mensagens = [
        ...execucao.falhas.map((falha) => `${falha.type}: ${falha.error}`),
        ...(execucao.erro ? [execucao.erro] : []),
      ];
      return (
        <span className="text-sm">
          {execucao.executadas.length > 0 ? (
            <span className="text-muted-foreground">{execucao.executadas.join(", ")}</span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
          {mensagens.length > 0 && (
            <span className="block text-destructive">{mensagens.join(" · ")}</span>
          )}
        </span>
      );
    },
  },
];

function Vazio({ filtro }: { filtro: FiltroResultado }) {
  const soFalhas = filtro === "falhas";
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center">
        {soFalhas ? (
          <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        ) : (
          <History className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        )}
        <p className="text-muted-foreground">
          {soFalhas
            ? "Nenhuma falha registrada."
            : "Nenhuma execução registrada ainda. O histórico aparece aqui quando uma regra ativa for acionada por mudança de status."}
        </p>
      </CardContent>
    </Card>
  );
}

export function RuleExecutionLogs() {
  const [filtro, setFiltro] = useState<FiltroResultado>("falhas");
  const {
    execucoes,
    contagens,
    contagensFalhou,
    recarregar,
    total,
    currentPage,
    totalPages,
    nextPage,
    prevPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useRuleExecutionLogs(filtro);

  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler o histórico";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            Histórico de execução
          </h2>
          {/* Quando a CONTAGEM falha, "nenhuma com falha" seria mentira: o zero vem do
              valor padrao, nao do banco. Nesse caso a tela diz que nao sabe. */}
          {contagensFalhou ? (
            <p className="text-sm text-destructive">
              Não foi possível contar as execuções — o total e o número de
              falhas acima da tabela não estão disponíveis agora. A lista abaixo
              continua válida.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {contagens.falhas > 0
                ? `${contagens.falhas} de ${contagens.total} execuções tiveram falha`
                : `${contagens.total} execuções registradas, nenhuma com falha`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filtro === "falhas" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("falhas")}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Somente falhas
          </Button>
          <Button
            variant={filtro === "todos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("todos")}
          >
            Todas
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={recarregar}
            disabled={isFetching}
            aria-label="Recarregar histórico"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          Carregando execuções...
        </div>
      )}

      {!isLoading && isError && (
        <Card className="border-destructive/40">
          <CardContent className="py-6 text-center space-y-3">
            <p className="text-sm text-destructive">
              Não foi possível ler o histórico: {mensagemErro}
            </p>
            <Button variant="outline" size="sm" onClick={recarregar}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && execucoes.length === 0 && (
        <Vazio filtro={filtro} />
      )}

      {!isLoading && !isError && execucoes.length > 0 && (
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <ResponsiveTable
                data={execucoes}
                columns={COLUNAS}
                ariaLabel="Histórico de execução das regras"
                keyExtractor={(execucao) => execucao.id}
                carregando={isFetching && !execucoes.length}
              />
            </CardContent>
          </Card>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Página {currentPage} de {totalPages} · {total} registros
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={prevPage}
                disabled={currentPage <= 1 || isFetching}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={nextPage}
                disabled={currentPage >= totalPages || isFetching}
              >
                Próxima
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default RuleExecutionLogs;
