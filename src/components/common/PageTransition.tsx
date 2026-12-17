import { motion, AnimatePresence, Variants } from "framer-motion";
import { useLocation } from "react-router-dom";
import { ReactNode, useMemo } from "react";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";
import { useReducedMotion } from "@/components/accessibility/ReducedMotion";

interface PageTransitionProps {
  children: ReactNode;
  mode?: "fade" | "slide" | "scale" | "slideUp" | "directional";
}

const variants: Record<string, Variants> = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  slide: {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 },
  },
  scale: {
    initial: { opacity: 0, scale: 0.95 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.05 },
  },
  slideUp: {
    initial: { opacity: 0, y: 15 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
  },
};

const reducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

export function PageTransition({
  children,
  mode = "fade",
}: PageTransitionProps) {
  const location = useLocation();
  const { direction } = useNavigationHistory();
  // Etapa 012/118: o key fica aqui, entao esta e a animacao de troca de tela do app.
  // Com "reduzir movimento" ligado (sistema ou preferencia salva), so o desvanecer
  // fica: sem deslocamento, sem desfoque, sem giro.
  const { motionEnabled } = useReducedMotion();

  const directionalVariants = useMemo(() => {
    const isBack = direction === "back";
    return {
      initial: {
        opacity: 0,
        x: isBack ? -30 : 30,
        filter: "blur(8px)",
      },
      animate: {
        opacity: 1,
        x: 0,
        filter: "blur(0px)",
      },
      exit: {
        opacity: 0,
        x: isBack ? 30 : -30,
        filter: "blur(8px)",
        zIndex: 0,
      },
    };
  }, [direction]);

  const fullVariants =
    mode === "directional" ? directionalVariants : variants[mode];
  const activeVariants = motionEnabled ? fullVariants : reducedVariants;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial="initial"
        animate="animate"
        exit="exit"
        variants={activeVariants}
        transition={
          motionEnabled
            ? { duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }
            : { duration: 0.12 }
        }
        className="w-full h-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Etapa 118 do plano de UX: a troca de tela e feita aqui, uma vez, ao redor das
 * rotas. Cada pagina recebe a propria key (o caminho da rota) e o
 * AnimatePresence mode="wait" finalmente ve a saida; antes, cada pagina montava
 * a sua transicao e a key do App descartava a arvore antes da saida.
 */
export function RouteTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { motionEnabled } = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial="initial"
        animate="animate"
        exit="exit"
        variants={motionEnabled ? variants.fade : reducedVariants}
        transition={
          motionEnabled ? { duration: 0.2, ease: "easeOut" } : { duration: 0.1 }
        }
        className="w-full h-full"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

// Wrapper for animated route content
export function AnimatedPage({ children }: { children: ReactNode }) {
  // Etapa 119: com menos movimento, so o desvanecer (sem deslocamento).
  const { motionEnabled } = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: motionEnabled ? 10 : 0 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionEnabled ? 0.3 : 0.12, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

// Staggered list animation for page content
export function StaggeredContent({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  // Etapa 119: sem menos movimento, os itens entram em cascata; com menos
  // movimento, todos aparecem juntos.
  const { motionEnabled } = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: motionEnabled
            ? { staggerChildren: 0.1, delayChildren: 0.1 }
            : { staggerChildren: 0, delayChildren: 0 },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggeredItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { motionEnabled } = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: motionEnabled ? 20 : 0 },
        visible: {
          opacity: 1,
          y: 0,
          transition: motionEnabled
            ? { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] }
            : { duration: 0 },
        },
      }}
    >
      {children}
    </motion.div>
  );
}
