import { StepProgress, type Step } from "@/components/common/StepProgress";

// Etapa 087: a conferencia de recebimento tem dois passos e nao mostrava em qual
// deles o operador estava. O resumo "Etapa X de 2" e o clique de volta para a
// leitura de etiquetas vivem aqui, longe do formulario.
const ETAPAS_CONFERENCIA: Step[] = [
  { id: "scan", title: "Ler etiquetas" },
  { id: "blind_entry", title: "Volumes e peso" },
];

interface ConferenciaEtapasProps {
  passo: "scan" | "blind_entry";
  /** Chamado quando o operador clica na primeira etapa ja vista. */
  onVoltarParaLeitura: () => void;
}

export function ConferenciaEtapas({
  passo,
  onVoltarParaLeitura,
}: ConferenciaEtapasProps) {
  return (
    <StepProgress
      steps={ETAPAS_CONFERENCIA}
      currentStep={passo === "scan" ? 0 : 1}
      size="sm"
      onStepClick={(indice) => {
        if (indice === 0) onVoltarParaLeitura();
      }}
    />
  );
}
