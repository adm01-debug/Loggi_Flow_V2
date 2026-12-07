import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useNavigationHistory } from "@/hooks/common/useNavigationHistory";

interface PageBackButtonProps {
  fallbackPath?: string;
  label?: string;
  className?: string;
  showLabel?: boolean;
}

export function PageBackButton({ 
  fallbackPath,
  label = "Voltar", 
  className,
  showLabel = true 
}: PageBackButtonProps) {
  const { goBack, canGoBack } = useNavigationHistory();
  const navigate = useNavigate();

  // Etapa 037: o componente nunca some. Na raiz vai para o destino do pai
  // declarado pela tela (fallbackPath) ou para a home - mesmo criterio do
  // botao do Header; o fallbackPath deixa de ser prop morta (etapa 026).
  const handleClick = useCallback(() => {
    if (!canGoBack && fallbackPath) {
      navigate(fallbackPath);
      return;
    }
    goBack("pagina");
  }, [canGoBack, fallbackPath, goBack, navigate]);

  const disabled = !canGoBack && !fallbackPath;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={handleClick}
        disabled={disabled}
        className={cn(
          "gap-2 text-nav-foreground hover:text-primary hover:bg-primary/5 transition-all font-bold uppercase tracking-wider text-[11px] group active:scale-95 px-3 py-1.5 h-auto rounded-lg border border-border/50 bg-background/50 backdrop-blur-sm",
          disabled && "opacity-30 cursor-not-allowed",
          className
        )}

        aria-label={label && label !== "Voltar" ? `Voltar para ${label}` : "Voltar"}
      >
        <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
        {showLabel && <span>{label}</span>}
      </Button>
    </motion.div>
  );
}
