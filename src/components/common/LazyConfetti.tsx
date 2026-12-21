import { lazy, Suspense, type ComponentProps } from "react";
import type ConfettiType from "react-confetti";

const Confetti = lazy(() => import("react-confetti"));

export function LazyConfetti(props: Omit<ComponentProps<typeof ConfettiType>, "ref">) {
  return (
    <Suspense fallback={null}>
      <Confetti {...props} />
    </Suspense>
  );
}
