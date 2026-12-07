import { CloudOff, RefreshCw, Trash2, WifiOff } from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/common/EmptyState";
import { InlineConfirm } from "@/components/common/InlineConfirm";
import { useFilaPendencias } from "@/hooks/common/useFilaPendencias";
import { useOnlineStatus } from "@/hooks/common/useOnlineStatus";
import { descreverOperacao } from "@/lib/filaPendencias";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

/**
 * Etapa 124 do plano de UX: a fila de operacoes sem conexao existia em um hook
 * sem leitor — o usuario acreditava ter salvo e nada era reenviado. Esta tela
 * mostra o que esta esperando, quando foi feito e permite reenviar ou descartar.
 */
export default function Pendencias() {
  const { operacoes, total, descartar } = useFilaPendencias();
  const { isOnline } = useOnlineStatus();

  const reenviar = () => {
    // O reenvio automatico e feito ao reconectar; aqui a acao recarrega a
    // pagina, que dispara a sincronizacao do ponto unico de reconexao.
    window.location.reload();
  };

  return (
    <MainLayout>
      <PageHeader
        title="Pendências de conexão"
        description="Operações feitas sem internet que ainda não chegaram ao servidor."
        icon={CloudOff}
        as="h1"
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={isOnline ? "secondary" : "destructive"}>
              {isOnline ? "Online" : "Sem conexão"}
            </Badge>
            <Button onClick={reenviar} disabled={!isOnline || total === 0}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Reenviar agora
            </Button>
          </div>
        }
      />

      {!isOnline && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
          <WifiOff className="w-4 h-4" />
          Você está sem conexão. As operações abaixo ficam guardadas neste
          aparelho e são reenviadas quando a internet voltar.
        </div>
      )}

      {total === 0 ? (
        <EmptyState
          icon={CloudOff}
          title="Nada esperando"
          description="Tudo o que você salvou já chegou ao servidor."
        />
      ) : (
        <ul className="space-y-2">
          {operacoes.map((op) => (
            <li
              key={op.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{descreverOperacao(op)}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(op.timestamp), {
                    addSuffix: true,
                    locale: ptBR,
                  })}
                </p>
              </div>
              <InlineConfirm
                message="Descartar esta operação? Ela não será enviada."
                confirmLabel="Descartar"
                onConfirm={() => descartar(op.id)}
              >
                <Button variant="ghost" size="sm">
                  <Trash2 className="w-4 h-4 mr-1" />
                  Descartar
                </Button>
              </InlineConfirm>
            </li>
          ))}
        </ul>
      )}
    </MainLayout>
  );
}
