import { Clock, Truck, CheckCircle2, XCircle, AlertTriangle, Package, Send, Loader2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type StatusType =
  | "pending" | "in_progress" | "completed" | "cancelled" | "error" | "warning"
  | "aguardando_producao" | "pronto_despacho" | "despachado" | "em_transito" | "saiu_entrega"
  | "entregue" | "finalizado" | "finalizada" | "ocorrencia" | "divergencia" | "atrasado"
  | "solicitada" | "chegou_expedicao" | "conferencia_ok"
  | "pendente" | "ativo" | "inativo"
  | "aguardando_liberacao" | "cotacao_frete" | "nf_emitida" | "cancelado";

export interface StatusConfig {
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  className: string;
  icon?: LucideIcon;
}

export const statusConfigs: Record<StatusType, StatusConfig> = {
  pending: { label: "Pendente", variant: "secondary", className: "bg-warning/10 text-warning border-warning/20", icon: Clock },
  in_progress: { label: "Em Andamento", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Loader2 },
  completed: { label: "Concluído", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  cancelled: { label: "Cancelado", variant: "secondary", className: "bg-muted text-muted-foreground", icon: XCircle },
  error: { label: "Erro", variant: "destructive", className: "bg-destructive/10 text-destructive border-destructive/20", icon: XCircle },
  warning: { label: "Atenção", variant: "secondary", className: "bg-warning/10 text-warning border-warning/20", icon: AlertTriangle },
  aguardando_producao: { label: "Aguardando Produção", variant: "outline", className: "bg-muted/50 text-muted-foreground", icon: Clock },
  pronto_despacho: { label: "Pronto p/ Despacho", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Package },
  despachado: { label: "Despachado", variant: "secondary", className: "bg-primary/10 text-primary border-primary/20", icon: Send },
  em_transito: { label: "Em Trânsito", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Truck },
  saiu_entrega: { label: "Saiu p/ Entrega", variant: "secondary", className: "bg-primary/10 text-primary border-primary/20", icon: Truck },
  entregue: { label: "Entregue", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  finalizado: { label: "Finalizado", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  finalizada: { label: "Finalizada", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  ocorrencia: { label: "Ocorrência", variant: "destructive", className: "bg-destructive/10 text-destructive border-destructive/20", icon: AlertTriangle },
  divergencia: { label: "Divergência", variant: "secondary", className: "bg-warning/10 text-warning border-warning/20", icon: AlertTriangle },
  atrasado: { label: "Atrasado", variant: "destructive", className: "bg-destructive/10 text-destructive border-destructive/20", icon: Clock },
  solicitada: { label: "Solicitada", variant: "outline", className: "bg-muted/50 text-muted-foreground", icon: Clock },
  // Etapa 001 do plano de coleta: os valores abaixo seguem o enum do banco
  // (`coleta_status`). "Agendada", "Coletada" e "Cancelada" nunca existiram em
  // `coletas.status` e faziam o badge cair no fallback cru do banco.
  chegou_expedicao: { label: "Na Expedição", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Package },
  conferencia_ok: { label: "Conferida", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  pendente: { label: "Pendente", variant: "secondary", className: "bg-warning/10 text-warning border-warning/20", icon: Clock },
  ativo: { label: "Ativo", variant: "secondary", className: "bg-success/10 text-success border-success/20", icon: CheckCircle2 },
  inativo: { label: "Inativo", variant: "secondary", className: "bg-muted text-muted-foreground", icon: XCircle },
  // Valores dos enums coleta_status e entrega_status que faltavam (E065): sem eles
  // o selo mostrava o codigo cru do banco.
  aguardando_liberacao: { label: "Aguardando Liberação", variant: "outline", className: "bg-muted/50 text-muted-foreground", icon: Clock },
  cotacao_frete: { label: "Cotação de Frete", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Clock },
  nf_emitida: { label: "NF Emitida", variant: "secondary", className: "bg-info/10 text-info border-info/20", icon: Package },
  cancelado: { label: "Cancelado", variant: "secondary", className: "bg-muted text-muted-foreground", icon: XCircle },
};

export function getStatusLabel(status: string): string {
  return statusConfigs[status as StatusType]?.label || status;
}

export function getStatusColor(status: string): string {
  return statusConfigs[status as StatusType]?.className || "bg-muted";
}

export const statusOptions = {
  entregas: [
    { value: "aguardando_producao", label: "Aguardando Produção" },
    { value: "pronto_despacho", label: "Pronto p/ Despacho" },
    { value: "despachado", label: "Despachado" },
    { value: "em_transito", label: "Em Trânsito" },
    { value: "saiu_entrega", label: "Saiu p/ Entrega" },
    { value: "entregue", label: "Entregue" },
    { value: "ocorrencia", label: "Ocorrência" },
  ],
  coletas: [
    { value: "aguardando_liberacao", label: "Aguardando Liberação" },
    { value: "solicitada", label: "Solicitada" },
    { value: "em_transito", label: "Em Trânsito" },
    { value: "chegou_expedicao", label: "Na Expedição" },
    { value: "conferencia_ok", label: "Conferida" },
    { value: "divergencia", label: "Divergência" },
    { value: "finalizada", label: "Finalizada" },
  ],
  fretesInternos: [
    { value: "pendente", label: "Pendente" },
    { value: "em_transito", label: "Em Trânsito" },
    { value: "entregue", label: "Entregue" },
    { value: "atrasado", label: "Atrasado" },
    { value: "cancelado", label: "Cancelado" },
  ],
};
