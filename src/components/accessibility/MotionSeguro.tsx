import { Component, ReactNode, lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import { useReducedMotion } from "./ReducedMotion";

/**
 * Etapa 162: o framer-motion completo entrava no chunk inicial (as paginas com
 * animacao carregam sob demanda). O `LazyMotion` sobe o motor de recursos sob
 * demanda e libera os componentes `m.*` sem o custo do bundle inteiro —
 * `domMax` e obrigatorio porque o menu inferior usa `layoutId`.
 */
const carregarRecursos = () =>
  import("framer-motion").then((mod) => mod.domMax);

const LazyMotion = lazy(() =>
  import("framer-motion").then((mod) => ({ default: mod.LazyMotion })),
);

function Carregador({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={children}>
      <LazyMotion features={carregarRecursos} strict>
        {children}
      </LazyMotion>
    </Suspense>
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
      <Carregador>{children}</Carregador>
    </MotionConfig>
  );
}
