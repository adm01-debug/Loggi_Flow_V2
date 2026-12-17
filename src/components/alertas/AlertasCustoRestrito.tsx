import { AlertTriangle, Lock } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";

/**
 * A leitura de `alertas_custo` e `notificacoes_custo` e admin-only no RLS:
 * para os demais papeis a consulta volta vazia sem erro. Em vez de uma tela
 * com zeros e botoes que falham, explica o motivo.
 */
export function AlertasCustoRestrito() {
  return (
    <div className="space-y-6">
      <h1 className="text-display flex items-center gap-3">
        <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-destructive/10">
          <AlertTriangle className="w-6 h-6 text-destructive" />
        </div>
        Alertas de Custo
      </h1>
      <div className="flex justify-center">
        <EmptyState
          icon={Lock}
          title="Somente administradores gerenciam alertas de custo"
          description="Seu perfil não tem acesso aos alertas nem às notificações de custo. Para ver ou configurar, peça a um administrador."
        />
      </div>
    </div>
  );
}
