/**
 * Tipos dos alertas de custo, num módulo próprio: `useCostAlerts.tsx` passou do
 * limite de 400 linhas (`max-lines`) só por causa deles. Reexportados pelo hook
 * para os ~8 arquivos que já importam daqui continuarem funcionando.
 */
export interface AlertaCusto {
  id: string;
  tipo: "transportadora" | "rota" | "global";
  transportadora_id: string | null;
  estado_destino: string | null;
  limite_mensal: number;
  limite_por_entrega: number | null;
  ativo: boolean;
  notificar_percentual: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  transportadora?: {
    id: string;
    nome_fantasia: string;
  };
}

export interface NotificacaoCusto {
  id: string;
  alerta_id: string;
  tipo_notificacao: "warning" | "critical" | "exceeded";
  mensagem: string;
  valor_atual: number;
  limite: number;
  percentual_atingido: number;
  lida: boolean;
  created_at: string;
}

export interface CostCheckResult {
  alerta: AlertaCusto;
  valor_atual: number;
  percentual: number;
  status: "ok" | "warning" | "critical" | "exceeded";
}
