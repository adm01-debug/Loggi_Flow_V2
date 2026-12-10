import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Package,
  Send,
  Truck,
} from "lucide-react";

/**
 * Colunas do quadro de entregas.
 *
 * Precisa cobrir todo status que a consulta devolve: a consulta só exclui
 * `finalizado`, então um status sem coluna aqui some da tela sem aviso — era o
 * caso de `aguardando_producao`, `cotacao_frete`, `saiu_entrega` e `ocorrencia`.
 * O contrato `tests/contracts/kanban-colunas.spec.ts` prova a cobertura e a ordem.
 */
export const COLUMNS = [
  {
    id: "aguardando_producao",
    title: "Aguardando Produção",
    icon: Clock,
    color: "text-muted-foreground",
    bgColor: "bg-muted/30",
  },
  {
    id: "cotacao_frete",
    title: "Cotação de Frete",
    icon: FileText,
    color: "text-info",
    bgColor: "bg-info/5",
  },
  {
    id: "pronto_despacho",
    title: "Pronto Despacho",
    icon: Package,
    color: "text-info",
    bgColor: "bg-info/5",
  },
  {
    id: "nf_emitida",
    title: "NF Emitida",
    icon: FileText,
    color: "text-primary",
    bgColor: "bg-primary/5",
  },
  {
    id: "despachado",
    title: "Despachado",
    icon: Send,
    color: "text-primary",
    bgColor: "bg-primary/5",
  },
  {
    id: "em_transito",
    title: "Em Trânsito",
    icon: Truck,
    color: "text-warning",
    bgColor: "bg-warning/5",
  },
  {
    id: "saiu_entrega",
    title: "Saiu para Entrega",
    icon: MapPin,
    color: "text-warning",
    bgColor: "bg-warning/5",
  },
  {
    id: "entregue",
    title: "Entregue",
    icon: CheckCircle2,
    color: "text-success",
    bgColor: "bg-success/5",
  },
  {
    id: "ocorrencia",
    title: "Ocorrência",
    icon: AlertTriangle,
    color: "text-destructive",
    bgColor: "bg-destructive/5",
  },
] as const;
