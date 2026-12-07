import { useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAutomationAuditLogs,
  type AcaoAutomatica,
  type FiltroAcao,
} from "@/hooks/integrations/useAutomationAuditLogs";
import { formatDateTime } from "@/lib/formatters";

/**
 * O que a automação das transportadoras fez sozinha (`automation_audit_logs`).
 *
 * O receptor `carrier-webhook-receiver` aceita o evento, registra aqui e **em seguida
 * muda `entregas.status`** (e abre `ocorrencias` quando o evento é de ocorrência).
 * A falha de recebimento já aparecia em "Falhas de entrada" do `WebhookManager`;
 * o acerto — a mudança efetiva no pedido — não aparecia em nenhuma tela.
 *
 * Abre em "Todas" de propósito: aqui o caso normal (status mudou sozinho) é justamente
 * o que a operação precisa conseguir ver e explicar ao cliente.
 */

function LinhaAcao({ acao }: { acao: AcaoAutomatica }) {
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm">
        {formatDateTime(acao.criadoEm)}
      </TableCell>
      <TableCell className="text-sm font-medium">{acao.acao}</TableCell>
      <TableCell className="text-sm">
        {acao.transportadora ?? (
          <span className="text-muted-foreground">—</span>
        )}
        {acao.evento && (
          <span className="block text-xs text-muted-foreground">
            {acao.evento}
          </span>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {acao.rastreio ?? <span className="text-muted-foreground">—</span>}
        {acao.entidade && (
          <span className="block text-xs text-muted-foreground">
            {acao.entidade}
            {acao.entidadeId ? ` · ${acao.entidadeId}` : ""}
          </span>
        )}
      </TableCell>
      <TableCell>
        <Badge variant={acao.ok ? "secondary" : "destructive"}>
          {acao.ok ? "OK" : acao.status}
        </Badge>
      </TableCell>
      <TableCell className="text-sm">
        {acao.duracaoMs !== null ? (
          <span className="text-muted-foreground">{acao.duracaoMs} ms</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        {acao.erro && (
          <span className="block text-destructive">{acao.erro}</span>
        )}
      </TableCell>
    </TableRow>
  );
}

function Vazio({ filtro }: { filtro: FiltroAcao }) {
  const soFalhas = filtro === "falhas";
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center">
        {soFalhas ? (
          <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        ) : (
          <Bot className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        )}
        <p className="text-muted-foreground">
          {soFalhas
            ? "Nenhuma ação automática falhou."
            : "Nenhuma ação automática registrada ainda. As linhas aparecem aqui quando uma transportadora envia um evento aceito pelo receptor de webhooks."}
        </p>
      </CardContent>
    </Card>
  );
}

export function AutomationAuditLogsPanel() {
  const [filtro, setFiltro] = useState<FiltroAcao>("todas");
  const {
    acoes,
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
  } = useAutomationAuditLogs(filtro);

  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler o histórico";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            Ações automáticas das transportadoras
          </h2>
          {/* Quando a CONTAGEM falha, "nenhuma falhou" seria mentira: o zero vem do
              valor padrao, nao do banco. Nesse caso a tela diz que nao sabe. */}
          {contagensFalhou ? (
            <p className="text-sm text-destructive">
              Não foi possível contar as ações — o total e o número de falhas
              acima da tabela não estão disponíveis agora. A lista abaixo
              continua válida.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {contagens.falhas > 0
                ? `${contagens.falhas} de ${contagens.total} ações automáticas falharam`
                : `${contagens.total} ações automáticas registradas, nenhuma com falha`}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filtro === "todas" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("todas")}
          >
            Todas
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
            aria-label="Recarregar ações automáticas"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          Carregando ações automáticas...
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

      {!isLoading && !isError && acoes.length === 0 && (
        <Vazio filtro={filtro} />
      )}

      {!isLoading && !isError && acoes.length > 0 && (
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Transportadora / evento</TableHead>
                    <TableHead>Rastreio / entidade</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead>Duração / erro</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {acoes.map((acao) => (
                    <LinhaAcao key={acao.id} acao={acao} />
                  ))}
                </TableBody>
              </Table>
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

export default AutomationAuditLogsPanel;
