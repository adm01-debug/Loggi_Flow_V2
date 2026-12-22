import { ReactNode } from "react";
import { LazyMotion, MotionConfig } from "framer-motion";
import { useReducedMotion } from "./ReducedMotion";

/**
 * Etapa 162: o framer-motion completo entrava no chunk inicial. O `LazyMotion`
 * carrega o motor de animacao sob demanda e libera os `m.*` sem o custo do
 * bundle inteiro. `domMax` (e nao `domAnimation`) porque o menu inferior usa
 * `layoutId`, que precisa das animacoes de layout.
 */
const carregarRecursos = () => import("framer-motion").then((mod) => mod.domMax);

/**
 * Fica acima de tudo que usa `m.*` (inclusive ConfirmProvider e RouteTransition,
 * montados antes do LazyProviders): `m` sem `LazyMotion` renderiza o estado
 * inicial e trava ali, sem animar.
 */
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={carregarRecursos} strict>
      {children}
    </LazyMotion>
  );
}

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
