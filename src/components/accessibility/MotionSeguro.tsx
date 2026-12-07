import { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { useReducedMotion } from "./ReducedMotion";

/**
 * Etapa 189: as animacoes que rodam em JavaScript (framer-motion) nao sao CSS,
 * entao a regra global de `data-reduce-motion` nao as alcancava — menu da barra
 * inferior (mola de escala), botao flutuante, trilha e cabecalho continuavam se
 * mexendo com a opcao ligada. `reducedMotion="always"` desliga transform e
 * layout, mantendo o desvanecer; "user" quando o movimento esta liberado, para
 * a preferencia do sistema operacional continuar valendo.
 */
export function MotionSeguro({ children }: { children: ReactNode }) {
  const { motionEnabled } = useReducedMotion();

  return (
    <MotionConfig reducedMotion={motionEnabled ? "user" : "always"}>
      {children}
    </MotionConfig>
  );
}
