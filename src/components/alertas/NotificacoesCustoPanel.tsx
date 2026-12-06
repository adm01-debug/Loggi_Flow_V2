import { Bell, Check, CheckCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import type { NotificacaoCusto } from "@/hooks/logistics/useCostAlerts";

interface NotificacoesCustoPanelProps {
  notificacoes: NotificacaoCusto[] | undefined;
  onMarcarLida: (id: string) => void;
  onMarcarTodas: () => void;
  marcando: boolean;
}

const TOM: Record<
  NotificacaoCusto["tipo_notificacao"],
  { label: string; variant: "soft-warning" | "soft-danger" | "destructive" }
> = {
  warning: { label: "Atenção", variant: "soft-warning" },
  critical: { label: "Crítico", variant: "soft-danger" },
  exceeded: { label: "Limite estourado", variant: "destructive" },
};

/**
 * Lista as notificações de custo ainda não lidas e dá a baixa nelas. O hook
 * `useCostAlerts` já buscava `notificacoes_custo` com `lida = false` e expunha
 * `markAsRead`/`markAllAsRead`, mas a tela só mostrava a contagem: o número
 * crescia e ninguém conseguia ver qual alerta disparou nem dar baixa.
 */
export function NotificacoesCustoPanel({
  notificacoes,
  onMarcarLida,
  onMarcarTodas,
  marcando,
}: NotificacoesCustoPanelProps) {
  const lista = notificacoes ?? [];

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold flex items-center gap-2">
          <Bell className="w-4 h-4 text-warning" /> Notificações não lidas
          {lista.length > 0 && (
            <Badge variant="soft-warning">{lista.length}</Badge>
          )}
        </h2>
        {lista.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={marcando}
            onClick={onMarcarTodas}
          >
            <CheckCheck className="w-4 h-4 mr-1" /> Marcar todas como lidas
          </Button>
        )}
      </div>

      {lista.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma notificação pendente.
        </p>
      ) : (
        <ul className="space-y-2">
          {lista.map((n) => {
            const tom = TOM[n.tipo_notificacao] ?? TOM.warning;
            return (
              <li
                key={n.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-border p-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={tom.variant}>{tom.label}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(n.created_at).toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{n.mensagem}</p>
                  <p className="text-xs text-muted-foreground">
                    Atual {formatCurrency(n.valor_atual)} · limite{" "}
                    {formatCurrency(n.limite)} ·{" "}
                    {Math.round(n.percentual_atingido)}% do limite
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={marcando}
                  onClick={() => onMarcarLida(n.id)}
                  aria-label={`Marcar notificação como lida: ${n.mensagem}`}
                >
                  <Check className="w-4 h-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
