// Helpers de apresentacao de status de entrega, extraidos de useDeliveryRoutes
// para manter o hook dentro do limite de 400 linhas (max-lines).
export const getStatusColor = (status: string): string => {
  switch (status) {
    case "aguardando_producao":
      return "#6B7280"; // gray
    case "pronto_despacho":
      return "#F59E0B"; // amber
    case "cotacao_frete":
      return "#8B5CF6"; // violet
    case "nf_emitida":
      return "#3B82F6"; // blue
    case "despachado":
      return "#10B981"; // emerald
    case "em_transito":
      return "#06B6D4"; // cyan
    case "saiu_entrega":
      return "#22C55E"; // green
    case "ocorrencia":
      return "#EF4444"; // red
    default:
      return "#6B7280"; // gray
  }
};

export const getStatusLabel = (status: string): string => {
  const labels: Record<string, string> = {
    aguardando_producao: "Aguardando Produção",
    pronto_despacho: "Pronto p/ Despacho",
    cotacao_frete: "Cotação Frete",
    nf_emitida: "NF Emitida",
    despachado: "Despachado",
    em_transito: "Em Trânsito",
    saiu_entrega: "Saiu p/ Entrega",
    ocorrencia: "Ocorrência",
  };
  return labels[status] || status;
};
