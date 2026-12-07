import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Etapa 112 do PLANO_UX_NAVEGACAO_200_ETAPAS: as 30 paginas sem estado de erro
 * mostravam tabela vazia ou tela em branco. Este e o componente unico: o que
 * falhou, o que fazer agora e um caminho alternativo.
 */
export interface ErrorStateProps {
  title?: string;
  description?: string;
  /** Texto do detalhe tecnico vindo do erro, exibido em letra miuda. */
  detail?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Rota do caminho alternativo (opcional). */
  alternativeTo?: string;
  alternativeLabel?: string;
  className?: string;
  size?: "sm" | "md";
}

export function ErrorState({
  title = "Nao foi possivel carregar esta area",
  description = "A conexao com o servidor falhou ou a resposta veio incompleta.",
  detail,
  onRetry,
  retryLabel = "Tentar novamente",
  alternativeTo,
  alternativeLabel = "Voltar",
  className,
  size = "md",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-destructive/30 bg-destructive/5",
        size === "sm" ? "gap-3 p-6" : "gap-4 p-10",
        className,
      )}
    >
      <div
        className={cn(
          "rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center",
          size === "sm" ? "h-10 w-10" : "h-14 w-14",
        )}
      >
        <AlertTriangle className={size === "sm" ? "h-5 w-5" : "h-7 w-7"} />
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className={cn("font-bold text-foreground", size === "sm" ? "text-sm" : "text-lg")}>
          {title}
        </h3>
        <p className={cn("text-muted-foreground", size === "sm" ? "text-xs" : "text-sm")}>
          {description}
        </p>
        {detail && (
          <p className="text-[11px] text-muted-foreground/80 break-words line-clamp-3">{detail}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button size={size === "sm" ? "sm" : "default"} onClick={onRetry} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            {retryLabel}
          </Button>
        )}
        {alternativeTo && (
          <Button
            size={size === "sm" ? "sm" : "default"}
            variant="ghost"
            onClick={() => {
              window.location.assign(alternativeTo);
            }}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            {alternativeLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
