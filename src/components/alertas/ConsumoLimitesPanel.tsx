import { Gauge, Loader2 } from "lucide-react";
import { ErrorState } from "@/components/common/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/formatters";
import { nomeDoAlerta } from "@/lib/textoAlertaCusto";
import type {
  AlertaCusto,
  CostCheckResult,
} from "@/hooks/logistics/useCostAlerts.tipos";

interface ConsumoLimitesPanelProps {
  alertas: AlertaCusto[];
  resultados: CostCheckResult[];
  erro: boolean;
  onTentarNovamente: () => void;
}

const TOM = {
  ok: { label: "Dentro do limite", variant: "soft-success", cor: "success" },
  warning: { label: "Atenção", variant: "soft-warning", cor: "warning" },
  critical: { label: "Crítico", variant: "soft-danger", cor: "danger" },
  exceeded: {
    label: "Limite estourado",
    variant: "destructive",
    cor: "danger",
  },
} as const;

/** Gasto de frete do mês corrente contra o limite de cada alerta ativo. */
export function ConsumoLimitesPanel({
  alertas,
  resultados,
  erro,
  onTentarNovamente,
}: ConsumoLimitesPanelProps) {
  if (alertas.length === 0) return null;

  const ativos = new Set(alertas.filter((a) => a.ativo).map((a) => a.id));
  const lista = resultados.filter((r) => ativos.has(r.alerta.id));

  const conteudo = () => {
    if (ativos.size === 0)
      return (
        <p className="text-sm text-muted-foreground">
          Nenhum alerta ativo para acompanhar.
        </p>
      );
    if (erro)
      return (
        <ErrorState
          title="Erro ao calcular o consumo"
          detail="Não foi possível ler as entregas do mês."
          onRetry={onTentarNovamente}
        />
      );
    if (lista.length === 0)
      return (
        <Loader2
          aria-label="Calculando o consumo"
          className="w-5 h-5 animate-spin mx-auto text-primary"
        />
      );
    return (
      <ul className="grid gap-2 sm:grid-cols-2">
        {lista.map(({ alerta, valor_atual, percentual, status }) => {
          const tom = TOM[status];
          const nome = nomeDoAlerta(alerta);
          const semLimite = alerta.limite_mensal <= 0;
          return (
            <li
              key={alerta.id}
              className="rounded-xl border border-border p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{nome}</p>
                <Badge variant={semLimite ? "secondary" : tom.variant}>
                  {semLimite ? "Sem limite definido" : tom.label}
                </Badge>
              </div>
              <p className="text-sm">
                {formatCurrency(valor_atual)} de{" "}
                {formatCurrency(alerta.limite_mensal)}
              </p>
              {!semLimite && (
                <>
                  <Progress
                    size="md"
                    color={tom.cor}
                    value={Math.min(100, percentual)}
                    aria-label={`Consumo do limite: ${nome}`}
                  />
                  <p className="text-xs text-muted-foreground">
                    {percentual.toFixed(1)}% do limite
                  </p>
                </>
              )}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <h2 className="font-bold flex items-center gap-2">
        <Gauge className="w-4 h-4 text-primary" /> Consumo dos limites no mês
      </h2>
      {conteudo()}
    </div>
  );
}
