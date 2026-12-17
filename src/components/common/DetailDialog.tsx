import { ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface DetailDialogProps {
  /** `null` fecha; um valor abre (vem do id na URL nas etapas 068-070). */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Cabe\u00e7alho fixo, rodap\u00e9 de a\u00e7\u00f5es sempre vis\u00edvel e scroll s\u00f3 no meio (etapa 080). */
  headerExtra?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Etapas 068-070 e 079-080 do PLANO_UX_NAVEGACAO_200_ETAPAS.
 *
 * Os detalhes de entrega, coleta e ocorr\u00eancia continuam em di\u00e1logo, mas com a
 * largura de um painel de leitura: no celular ocupa a tela inteira, no desktop
 * ganha largura confort\u00e1vel, e o conte\u00fado rola dentro (o corpo nunca empurra
 * as a\u00e7\u00f5es para fora da tela).
 */
export function DetailDialog({
  open,
  onOpenChange,
  title,
  headerExtra,
  footer,
  children,
  className,
}: DetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex flex-col gap-0 p-0 overflow-hidden",
          "h-[100dvh] w-screen max-w-none rounded-none",
          "sm:h-auto sm:max-h-[90vh] sm:w-full sm:max-w-3xl sm:rounded-lg",
          className,
        )}
      >
        <div className="shrink-0 border-b border-border/60 px-5 py-4 pr-12 sm:px-6">
          {/* Etapa 147: o titulo vai no DialogTitle, senao o dialogo fica sem
              nome acessivel e o leitor de tela anuncia so "dialogo". */}
          <DialogTitle className="flex flex-wrap items-center gap-2 text-lg font-semibold leading-none">
            {title}
            {headerExtra}
          </DialogTitle>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-border/60 bg-background px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
