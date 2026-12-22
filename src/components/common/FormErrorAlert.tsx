import type { ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FormErrorAlertProps {
  /** Erro da mutation de salvamento; `null` esconde o aviso. */
  error: { message: ReactNode } | null | undefined;
  /** Texto curto dizendo o que falhou ("N\u00e3o foi poss\u00edvel salvar o cliente"). */
  title?: string;
  /** Repete o envio com o que o usu\u00e1rio digitou, sem fechar o di\u00e1logo. */
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

/**
 * Etapa 083 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Falha de salvamento passa a aparecer dentro do di\u00e1logo, com o formul\u00e1rio
 * intacto, em vez de s\u00f3 um toast que desaparece em segundos e faz o operador
 * perder tudo o que digitou.
 */
export function FormErrorAlert({
  error,
  title = "N\u00e3o foi poss\u00edvel salvar",
  onRetry,
  retrying,
  className,
}: FormErrorAlertProps) {
  if (!error) return null;
  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium text-destructive">{title}</p>
        <p className="break-words text-muted-foreground">{error.message}</p>
        <p className="text-xs text-muted-foreground">
          O que voc\u00ea digitou continua aqui. Corrija o campo ou tente de
          novo.
        </p>
      </div>
      {onRetry && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0 gap-1.5"
          onClick={onRetry}
          disabled={retrying}
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", retrying && "animate-spin")}
          />
          Tentar de novo
        </Button>
      )}
    </div>
  );
}
