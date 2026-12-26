import { formatCurrency } from "@/lib/formatters";
import type {
  AlertaCusto,
  CostCheckResult,
} from "@/hooks/logistics/useCostAlerts.tipos";

export function nomeDoAlerta(alerta: AlertaCusto): string {
  if (alerta.tipo === "transportadora")
    return alerta.transportadora?.nome_fantasia ?? "Transportadora";
  if (alerta.tipo === "rota") return `Rota ${alerta.estado_destino}`;
  return "Total Geral";
}

export function mensagemDoEstouro(result: CostCheckResult): string {
  const nome = nomeDoAlerta(result.alerta);
  const percentual = result.percentual.toFixed(1);
  if (result.status === "exceeded")
    return `🚨 LIMITE EXCEDIDO: ${nome} atingiu ${percentual}% do limite mensal (${formatCurrency(result.valor_atual)} de ${formatCurrency(result.alerta.limite_mensal)})`;
  if (result.status === "critical")
    return `⚠️ ALERTA CRÍTICO: ${nome} está em ${percentual}% do limite mensal`;
  return `💰 Atenção: ${nome} atingiu ${percentual}% do limite de custo mensal`;
}
