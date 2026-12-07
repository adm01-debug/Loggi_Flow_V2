import { useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  MapPin,
  RefreshCw,
} from "lucide-react";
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
import { toast } from "sonner";
import {
  useTrackingAlerts,
  SEVERIDADE_ALTA,
  type AlertaRastreamento,
  type FiltroAlerta,
} from "@/hooks/logistics/useTrackingAlerts";
import { formatDateTime } from "@/lib/formatters";

/**
 * Alertas de rastreamento com baixa (`rastreamento_alertas`).
 *
 * O webhook do Lalamove grava aqui pedido cancelado, pedido expirado e evento não
 * tratado — e o comentário da própria edge diz "registra o alerta para alguém ver".
 * Nenhuma tela lia a tabela: pedido cancelado pela transportadora sumia, e o fluxo de
 * baixa (`resolved` / `resolved_at`, com policy de UPDATE pronta) nunca existiu na UI.
 *
 * Abre em "Abertos" porque alerta já baixado não muda decisão.
 */

const TIPO_LABEL: Record<string, string> = {
  order_canceled: "Pedido cancelado",
  order_expired: "Pedido expirado",
  evento_desconhecido: "Evento não tratado",
};

function rotuloTipo(tipo: string): string {
  return TIPO_LABEL[tipo] ?? tipo;
}

/** Resumo do cabeçalho: a severidade alta só entra na frase quando existe. */
function resumoAbertos(abertos: number, altos: number): string {
  if (abertos === 0) return "Nenhum alerta aberto";
  if (altos === 0) return `${abertos} alertas abertos`;
  return `${abertos} alertas abertos · ${altos} de severidade alta`;
}

function LinhaAlerta({
  alerta,
  onBaixar,
  baixando,
}: {
  alerta: AlertaRastreamento;
  onBaixar: (id: string) => void;
  baixando: boolean;
}) {
  const alta = alerta.severidade === SEVERIDADE_ALTA;
  const temCoordenada = alerta.latitude !== null && alerta.longitude !== null;
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm">
        {formatDateTime(alerta.criadoEm)}
      </TableCell>
      <TableCell className="text-sm font-medium">
        {rotuloTipo(alerta.tipo)}
        <Badge
          variant={alta ? "destructive" : "secondary"}
          className="ml-2 text-xs"
        >
          {alerta.severidade}
        </Badge>
      </TableCell>
      <TableCell className="text-sm">
        {alerta.pedidoLalamove}
        {alerta.coletaId && (
          <span className="block text-xs text-muted-foreground">
            coleta {alerta.coletaId}
          </span>
        )}
      </TableCell>
      <TableCell className="text-sm">
        {alerta.mensagem}
        {temCoordenada && (
          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3 w-3" />
            {alerta.latitude}, {alerta.longitude}
          </span>
        )}
      </TableCell>
      <TableCell className="text-right">
        {alerta.resolvido ? (
          <span className="text-xs text-muted-foreground">
            baixado
            {alerta.resolvidoEm
              ? ` em ${formatDateTime(alerta.resolvidoEm)}`
              : ""}
          </span>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onBaixar(alerta.id)}
            disabled={baixando}
          >
            {baixando ? "Baixando..." : "Dar baixa"}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

function Vazio({ filtro }: { filtro: FiltroAlerta }) {
  const soAbertos = filtro === "abertos";
  return (
    <Card className="border-dashed">
      <CardContent className="py-8 text-center">
        {soAbertos ? (
          <CheckCircle2 className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        ) : (
          <BellRing className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        )}
        <p className="text-muted-foreground">
          {soAbertos
            ? "Nenhum alerta aberto."
            : "Nenhum alerta registrado ainda. As linhas aparecem aqui quando a transportadora cancela ou expira um pedido, ou manda um evento que o sistema não trata."}
        </p>
      </CardContent>
    </Card>
  );
}

export function TrackingAlertsPanel() {
  const [filtro, setFiltro] = useState<FiltroAlerta>("abertos");
  const {
    alertas,
    contagens,
    contagensFalhou,
    recarregar,
    darBaixa,
    idEmBaixa,
    total,
    currentPage,
    totalPages,
    nextPage,
    prevPage,
    isLoading,
    isFetching,
    isError,
    error,
  } = useTrackingAlerts(filtro);

  const mensagemErro =
    error instanceof Error ? error.message : "falha ao ler os alertas";

  const baixar = async (id: string) => {
    try {
      await darBaixa(id);
      toast.success("Alerta baixado");
    } catch (erro) {
      toast.error(
        erro instanceof Error
          ? `Não foi possível dar baixa: ${erro.message}`
          : "Não foi possível dar baixa no alerta",
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <BellRing className="h-5 w-5 text-primary" />
            Alertas de rastreamento
          </h2>
          {/* Com a CONTAGEM quebrada, "nenhum alerta aberto" seria mentira: o zero vem
              do valor padrao, nao do banco. Nesse caso a tela diz que nao sabe. */}
          {contagensFalhou ? (
            <p className="text-sm text-destructive">
              Não foi possível contar os alertas — o número de abertos acima da
              tabela não está disponível agora. A lista abaixo continua válida.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {resumoAbertos(contagens.abertos, contagens.abertosAltos)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filtro === "abertos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("abertos")}
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Abertos
          </Button>
          <Button
            variant={filtro === "todos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltro("todos")}
          >
            Todos
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={recarregar}
            disabled={isFetching}
            aria-label="Recarregar alertas de rastreamento"
          >
            <RefreshCw
              className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            />
          </Button>
        </div>
      </div>

      {isLoading && (
        <div className="text-center py-8 text-muted-foreground">
          Carregando alertas...
        </div>
      )}

      {!isLoading && isError && (
        <Card className="border-destructive/40">
          <CardContent className="py-6 text-center space-y-3">
            <p className="text-sm text-destructive">
              Não foi possível ler os alertas: {mensagemErro}
            </p>
            <Button variant="outline" size="sm" onClick={recarregar}>
              Tentar de novo
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && alertas.length === 0 && (
        <Vazio filtro={filtro} />
      )}

      {!isLoading && !isError && alertas.length > 0 && (
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Quando</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Pedido / coleta</TableHead>
                    <TableHead>Mensagem</TableHead>
                    <TableHead className="text-right">Baixa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alertas.map((alerta) => (
                    <LinhaAlerta
                      key={alerta.id}
                      alerta={alerta}
                      onBaixar={baixar}
                      baixando={idEmBaixa === alerta.id}
                    />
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

export default TrackingAlertsPanel;
