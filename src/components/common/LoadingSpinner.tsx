import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "default" | "lg";
  className?: string;
  text?: string;
}

const sizes = { sm: "w-4 h-4", default: "w-6 h-6", lg: "w-8 h-8" };

export function LoadingSpinner({
  size = "default",
  className,
  text,
}: LoadingSpinnerProps) {
  return (
    <div className={cn("flex items-center justify-center gap-2", className)}>
      <Loader2 className={cn("animate-spin text-primary", sizes[size])} />
      {text && <span className="text-muted-foreground text-sm">{text}</span>}
    </div>
  );
}

/** Substitui o bloco repetido em /conciliacao-automatica, /dashboard-cotacoes e /relatorios. */
export function PageLoader({ text = "Carregando..." }: { text?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-4 min-h-[60vh]"
    >
      <Loader2 className="w-10 h-10 text-primary animate-spin" />
      <p className="text-sm font-black uppercase tracking-[0.3em] text-white/60">
        {text}
      </p>
    </div>
  );
}

export function InlineLoader() {
  return <Loader2 className="w-4 h-4 animate-spin inline" />;
}
