import type { Step } from "@/components/common/StepProgress";

// Etapa 086/087 do plano de UX: o fluxo de cotacao de frete tem quatro passos
// desde a etapa 086 (`FlowStep` em `useQuotationFlow`), mas nenhum indicador os
// mostrava. A lista vive aqui para a tela desenhar sem crescer alem do limite.
export const PASSOS_COTACAO: Step[] = [
  { id: "dados", title: "Dados da carga" },
  { id: "resultados", title: "Resultados" },
  { id: "comparar", title: "Comparar" },
  { id: "despachar", title: "Despachar" },
];
