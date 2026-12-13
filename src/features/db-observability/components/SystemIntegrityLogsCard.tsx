import { useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ResponsiveTable } from "@/components/common/ResponsiveTable";
import type { ResponsiveColumn } from "@/components/common/ResponsiveTable";
import {
  useSystemIntegrityLogs,
  type ReparoSistema,
  type FiltroReparo,
} from "../hooks/useSystemIntegrityLogs";
import { formatDateTime } from "@/lib/formatters";

/**
 * O que o auto-reparo corrigiu (`system_integrity_logs`).
 *
 * O indicador de status do app (`RealtimeStatus`) invoca `nexus-auto-healing`, que
 * corrige dados de produção e responde "N inconsistências reparadas". Nenhuma tela
 * mostrava **quais**: o reparo mudava o dado e não deixava rastro visível.
 */

const COLUNAS: ResponsiveColumn<ReparoSistema>[] = [
  {
    key: "quando",
    header: "Quando",
    priority: 3,
    mobileLabel: "Quando",
    className: "whitespace-nowrap text-sm",
    render: (reparo) => <>{formatDateTime(reparo.criadoEm)}</>,
  },
  {
    key: "tipo",
    header: "Tipo",
    priority: 1,
    className: "text-sm font-medium",
    render: (reparo) => (
      <>
        {reparo.tipo}
        <Badge variant="outline" className="ml-2 text-xs">
          {reparo.severidade}
        </Badge>
      </>
    ),
  },
  {
    key: "descricao",
    header: "O que foi feito",
    priority: 1,
    className: "text-sm",
    render: (reparo) => <>{reparo.descricao}</>,
  },
  {
    key: "entidade",
    header: "Entidade",
    priority: 2,
    mobileLabel: "Entidade",
    className: "text-sm",
    render: (reparo) => (
      <>
        {reparo.entidade ?? <span className="text-muted-foreground">—</span>}
        {reparo.entidadeId && (
          <span className="block text-xs text-muted-foreground">{reparo.entidadeId}</span>
        )}
      </>
    ),
  },
  {
    key: "resultado",
    header: "Resultado",
    priority: 1,
    render: (reparo) => (
      <>
        <Badge variant={reparo.sucesso ? "secondary" : "destructive"}>
          {reparo.sucesso ? "OK" : "Falhou"}
        </Badge>
        {reparo.erro && <span className="block text-xs text-destructive">{reparo.erro}</span>}
      </>
    ),
  },
];

function Vazio({ filtro }: { filtro: FiltroReparo }) {
  const soFalhas = filtro === "falhas";
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center">
        {soFalhas ? (
          <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        ) : (
          <Wrench className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        )}
        <p className="text-muted-foreground">
          {soFalhas
            ? "Nenhum reparo falhou."
            : "Nenhum reparo registrado ainda. As linhas aparecem aqui quando o auto-reparo encontra e corrige uma inconsistência — quando não há nada a corrigir, ele não grava."}
        </p>
      </CardContent>
    </Card>
  );
}

/** Resumo do cabeçalho, sem ternário aninhado. */
function resumoReparos(total: number, falhas: number): string {
  if (total === 0) return "Nenhum reparo registrado";
  if (falhas === 0) return `${total} reparos registrados, nenhum com falha`;
  return `${falhas} de ${total} reparos falharam`;
}

export function SystemIntegrityLogsCard() {
  const [filtro, setFiltro] = useState<FiltroReparo>("todos");
  const {
    reparos,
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
  } = useSystemIntegrityLogs(filtro);

  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler o histórico";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Wrench className="h-5 w-5 text-primary" />
            Histórico do auto-reparo
          </h2>
          {/* Com a CONTAGEM quebrada, "nenhum com falha" seria mentira: o zero vem do
              valor padrao, nao do banco. Nesse caso a tela diz que nao sabe. */}
          {contagensFalhou ? (
            <p className="text-sm text-destructive">
              Não foi possível contar os reparos — o total e o número de falhas
              acima da tabela não estão disponíveis agora. A lista abaixo
              continua válida.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {resumoReparos(contagens.total, contagens.falhas)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filtro === "todos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("todos")}
          >
            Todos
          </Button>
          <Button
            variant={filtro === "falhas" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("falhas")}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Somente falhas
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={recarregar}
            disabled={isFetching}
            aria-label="Recarregar histórico do auto-reparo"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          Carregando reparos...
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

      {!isLoading && !isError && reparos.length === 0 && (
        <Vazio filtro={filtro} />
      )}

      {!isLoading && !isError && reparos.length > 0 && (
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <ResponsiveTable
                data={reparos}
                keyExtractor={(reparo) => String(reparo.id)}
                columns={COLUNAS}
                ariaLabel="Reparos de integridade executados"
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

export default SystemIntegrityLogsCard;
